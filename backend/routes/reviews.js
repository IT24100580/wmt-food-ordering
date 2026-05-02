const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const Review = require('../models/Review');
const User = require('../models/User');
const Restaurant = require('../models/Restaurant');
const Order = require('../models/Order');
const router = express.Router();

// Middleware to verify user token
const verifyUser = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'No token provided'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.userId);

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token or user not found'
      });
    }

    req.user = user;
    next();
  } catch (error) {
    res.status(401).json({
      success: false,
      message: 'Invalid token'
    });
  }
};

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

    if (!adminUser || !adminUser.isActive || !adminUser.hasPermission('reviews')) {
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

// @route   GET /api/reviews
// @desc    Get all reviews (admin only)
// @access  Private (Admin only)
router.get('/', verifyAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, restaurant, rating } = req.query;
    
    let query = {};
    
    if (restaurant) {
      query.restaurant = restaurant;
    }
    
    if (rating) {
      query.rating = parseInt(rating);
    }

    const reviews = await Review.find(query)
      .populate('user', 'name email')
      .populate('restaurant', 'name cuisine')
      .populate('order', 'createdAt totalPrice')
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .sort({ createdAt: -1 });

    const total = await Review.countDocuments(query);

    res.json({
      success: true,
      data: {
        reviews,
        pagination: {
          current: page,
          pages: Math.ceil(total / limit),
          total
        }
      }
    });
  } catch (error) {
    console.error('Get reviews error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching reviews'
    });
  }
});

// @route   GET /api/reviews/restaurant/:restaurantId
// @desc    Get reviews by restaurant
// @access  Public
router.get('/restaurant/:restaurantId', async (req, res) => {
  try {
    const { page = 1, limit = 10, rating } = req.query;
    
    let query = { restaurant: req.params.restaurantId };
    
    if (rating) {
      query.rating = parseInt(rating);
    }

    const reviews = await Review.find(query)
      .populate('user', 'name')
      .populate('order', 'createdAt')
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .sort({ createdAt: -1 });

    const total = await Review.countDocuments(query);

    res.json({
      success: true,
      data: {
        reviews,
        pagination: {
          current: page,
          pages: Math.ceil(total / limit),
          total
        }
      }
    });
  } catch (error) {
    console.error('Get restaurant reviews error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching restaurant reviews'
    });
  }
});

// @route   GET /api/reviews/user/:userId
// @desc    Get reviews by user
// @access  Private
router.get('/user/:userId', async (req, res) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'No token provided'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Check if it's an admin or user token
    const admin = await require('../models/Admin').findById(decoded.adminId);
    const user = await User.findById(decoded.userId);

    let reviews;
    
    if (admin && admin.isActive && admin.hasPermission('reviews')) {
      // Admin can see any user's reviews
      reviews = await Review.find({ user: req.params.userId })
        .populate('restaurant', 'name cuisine')
        .populate('order', 'createdAt totalPrice')
        .sort({ createdAt: -1 });
    } else if (user && user.isActive && user._id.toString() === req.params.userId) {
      // User can only see their own reviews
      reviews = await Review.find({ user: req.params.userId })
        .populate('restaurant', 'name cuisine')
        .populate('order', 'createdAt totalPrice')
        .sort({ createdAt: -1 });
    } else {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized access'
      });
    }

    res.json({
      success: true,
      data: reviews
    });
  } catch (error) {
    console.error('Get user reviews error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching user reviews'
    });
  }
});

// @route   GET /api/reviews/:id
// @desc    Get review by ID
// @access  Private
router.get('/:id', async (req, res) => {
  try {
    const review = await Review.findById(req.params.id)
      .populate('user', 'name email')
      .populate('restaurant', 'name cuisine')
      .populate('order', 'createdAt totalPrice');

    if (!review) {
      return res.status(404).json({
        success: false,
        message: 'Review not found'
      });
    }

    res.json({
      success: true,
      data: review
    });
  } catch (error) {
    console.error('Get review error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching review'
    });
  }
});

// @route   POST /api/reviews
// @desc    Create a new review
// @access  Private (User only)
router.post('/', verifyUser, [
  body('restaurant').isMongoId().withMessage('Valid restaurant ID is required'),
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('review').trim().isLength({ min: 10, max: 1000 }).withMessage('Review must be between 10 and 1000 characters'),
  body('order').optional().isMongoId().withMessage('Valid order ID is required')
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

    const { restaurant, rating, review, order, images } = req.body;

    // Check if restaurant exists
    const restaurantDoc = await Restaurant.findById(restaurant);
    if (!restaurantDoc) {
      return res.status(400).json({
        success: false,
        message: 'Restaurant not found'
      });
    }

    // Check if order exists and belongs to user
    if (order) {
      const orderDoc = await Order.findOne({ _id: order, user: req.user._id });
      if (!orderDoc) {
        return res.status(400).json({
          success: false,
          message: 'Order not found or does not belong to user'
        });
      }
    }

    // Check if user already reviewed this restaurant
    const existingReview = await Review.findOne({ user: req.user._id, restaurant });
    if (existingReview) {
      return res.status(400).json({
        success: false,
        message: 'You have already reviewed this restaurant'
      });
    }

    // Create review
    const reviewDoc = new Review({
      user: req.user._id,
      restaurant,
      rating,
      review,
      order,
      images: images || []
    });

    await reviewDoc.save();

    const populatedReview = await Review.findById(reviewDoc._id)
      .populate('user', 'name email')
      .populate('restaurant', 'name cuisine')
      .populate('order', 'createdAt totalPrice');

    res.status(201).json({
      success: true,
      message: 'Review created successfully',
      data: populatedReview
    });
  } catch (error) {
    console.error('Create review error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error creating review'
    });
  }
});

// @route   PUT /api/reviews/:id
// @desc    Update review
// @access  Private (User only)
router.put('/:id', verifyUser, [
  body('rating').optional().isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('review').optional().trim().isLength({ min: 10, max: 1000 }).withMessage('Review must be between 10 and 1000 characters')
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

    const review = await Review.findOne({ _id: req.params.id, user: req.user._id });

    if (!review) {
      return res.status(404).json({
        success: false,
        message: 'Review not found or does not belong to user'
      });
    }

    const { rating, review: reviewText, images } = req.body;

    if (rating) review.rating = rating;
    if (reviewText) review.review = reviewText;
    if (images) review.images = images;

    await review.save();

    const populatedReview = await Review.findById(review._id)
      .populate('user', 'name email')
      .populate('restaurant', 'name cuisine')
      .populate('order', 'createdAt totalPrice');

    res.json({
      success: true,
      message: 'Review updated successfully',
      data: populatedReview
    });
  } catch (error) {
    console.error('Update review error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating review'
    });
  }
});

// @route   DELETE /api/reviews/:id
// @desc    Delete review
// @access  Private (User only)
router.delete('/:id', verifyUser, async (req, res) => {
  try {
    const review = await Review.findOne({ _id: req.params.id, user: req.user._id });

    if (!review) {
      return res.status(404).json({
        success: false,
        message: 'Review not found or does not belong to user'
      });
    }

    await Review.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Review deleted successfully'
    });
  } catch (error) {
    console.error('Delete review error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error deleting review'
    });
  }
});

module.exports = router;
