const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const Food = require('../models/Food');
const Restaurant = require('../models/Restaurant');
const router = express.Router();

// Middleware to verify admin token
const verifyAdmin = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'No token provided'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const Admin = require('../models/Admin');
    const adminUser = await Admin.findById(decoded.adminId);

    if (!adminUser || !adminUser.isActive || !adminUser.hasPermission('food')) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized access'
      });
    }

    req.admin = adminUser;
    next();
  } catch (error) {
    res.status(401).json({
      success: false,
      message: 'Invalid token'
    });
  }
};

// @route   GET /api/food
// @desc    Get all food items
// @access  Public
router.get('/', async (req, res) => {
  try {
    const { page = 1, limit = 10, category, restaurant, search, available } = req.query;
    
    let query = {};
    
    if (available !== 'false') {
      query.isAvailable = true;
    }
    
    if (category) {
      query.category = category;
    }
    
    if (restaurant) {
      query.restaurant = restaurant;
    }
    
    if (search) {
      query.$or = [
        { name: new RegExp(search, 'i') },
        { description: new RegExp(search, 'i') },
        { category: new RegExp(search, 'i') }
      ];
    }

    const foodItems = await Food.find(query)
      .populate('restaurant', 'name cuisine rating')
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .sort({ createdAt: -1 });

    const total = await Food.countDocuments(query);

    res.json({
      success: true,
      data: {
        foodItems,
        pagination: {
          current: page,
          pages: Math.ceil(total / limit),
          total
        }
      }
    });
  } catch (error) {
    console.error('Get food items error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching food items'
    });
  }
});

// @route   GET /api/food/restaurant/:restaurantId
// @desc    Get food items by restaurant
// @access  Public
router.get('/restaurant/:restaurantId', async (req, res) => {
  try {
    const { restaurantId } = req.params;
    const { category } = req.query;
    
    let query = { 
      restaurant: restaurantId,
      isAvailable: true
    };
    
    if (category) {
      query.category = category;
    }

    const foodItems = await Food.find(query)
      .populate('restaurant', 'name cuisine rating')
      .sort({ category: 1, name: 1 });

    res.json({
      success: true,
      data: foodItems
    });
  } catch (error) {
    console.error('Get restaurant food items error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching restaurant food items'
    });
  }
});

// @route   GET /api/food/:id
// @desc    Get food item by ID
// @access  Public
router.get('/:id', async (req, res) => {
  try {
    const foodItem = await Food.findById(req.params.id).populate('restaurant', 'name cuisine rating');
    
    if (!foodItem || !foodItem.isAvailable) {
      return res.status(404).json({
        success: false,
        message: 'Food item not found'
      });
    }

    res.json({
      success: true,
      data: foodItem
    });
  } catch (error) {
    console.error('Get food item error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching food item'
    });
  }
});

// @route   POST /api/food
// @desc    Create a new food item
// @access  Private (Admin only)
router.post('/', verifyAdmin, [
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name must be between 2 and 100 characters'),
  body('price').isFloat({ min: 0 }).withMessage('Price must be a positive number'),
  body('category').trim().notEmpty().withMessage('Category is required'),
  body('restaurant').isMongoId().withMessage('Valid restaurant ID is required'),
  body('description').optional().isLength({ max: 500 }).withMessage('Description cannot exceed 500 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    // Check if restaurant exists
    const restaurant = await Restaurant.findById(req.body.restaurant);
    if (!restaurant) {
      return res.status(400).json({
        success: false,
        message: 'Restaurant not found'
      });
    }

    const foodItem = new Food(req.body);
    await foodItem.save();

    const populatedFood = await Food.findById(foodItem._id).populate('restaurant', 'name cuisine rating');

    res.status(201).json({
      success: true,
      message: 'Food item created successfully',
      data: populatedFood
    });
  } catch (error) {
    console.error('Create food item error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error creating food item'
    });
  }
});

// @route   PUT /api/food/:id
// @desc    Update food item
// @access  Private (Admin only)
router.put('/:id', verifyAdmin, [
  body('name').optional().trim().isLength({ min: 2, max: 100 }).withMessage('Name must be between 2 and 100 characters'),
  body('price').optional().isFloat({ min: 0 }).withMessage('Price must be a positive number'),
  body('category').optional().trim().notEmpty().withMessage('Category cannot be empty'),
  body('description').optional().isLength({ max: 500 }).withMessage('Description cannot exceed 500 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    // If restaurant is being updated, check if it exists
    if (req.body.restaurant) {
      const restaurant = await Restaurant.findById(req.body.restaurant);
      if (!restaurant) {
        return res.status(400).json({
          success: false,
          message: 'Restaurant not found'
        });
      }
    }

    const foodItem = await Food.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate('restaurant', 'name cuisine rating');

    if (!foodItem) {
      return res.status(404).json({
        success: false,
        message: 'Food item not found'
      });
    }

    res.json({
      success: true,
      message: 'Food item updated successfully',
      data: foodItem
    });
  } catch (error) {
    console.error('Update food item error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating food item'
    });
  }
});

// @route   DELETE /api/food/:id
// @desc    Delete food item
// @access  Private (Admin only)
router.delete('/:id', verifyAdmin, async (req, res) => {
  try {
    const foodItem = await Food.findByIdAndDelete(req.params.id);

    if (!foodItem) {
      return res.status(404).json({
        success: false,
        message: 'Food item not found'
      });
    }

    res.json({
      success: true,
      message: 'Food item deleted successfully'
    });
  } catch (error) {
    console.error('Delete food item error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error deleting food item'
    });
  }
});

module.exports = router;
