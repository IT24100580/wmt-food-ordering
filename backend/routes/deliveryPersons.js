const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const DeliveryPerson = require('../models/DeliveryPerson');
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

    if (!adminUser || !adminUser.isActive || !adminUser.hasPermission('delivery')) {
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

// @route   GET /api/delivery-persons
// @desc    Get all delivery persons
// @access  Private (Admin only)
router.get('/', verifyAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, available, search } = req.query;
    
    let query = { isActive: true };
    
    if (available === 'true') {
      query.isAvailable = true;
    } else if (available === 'false') {
      query.isAvailable = false;
    }
    
    if (search) {
      query.$or = [
        { name: new RegExp(search, 'i') },
        { email: new RegExp(search, 'i') },
        { phone: new RegExp(search, 'i') }
      ];
    }
    
    const deliveryPersons = await DeliveryPerson.find(query)
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .sort({ createdAt: -1 });

    const total = await DeliveryPerson.countDocuments(query);

    res.json({
      success: true,
      data: {
        deliveryPersons,
        pagination: {
          current: page,
          pages: Math.ceil(total / limit),
          total
        }
      }
    });
  } catch (error) {
    console.error('Get delivery persons error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching delivery persons'
    });
  }
});

// @route   GET /api/delivery-persons/available
// @desc    Get available delivery persons
// @access  Private (Admin only)
router.get('/available', verifyAdmin, async (req, res) => {
  try {
    const availableDeliveryPersons = await DeliveryPerson.findAvailable();
    
    res.json({
      success: true,
      data: availableDeliveryPersons
    });
  } catch (error) {
    console.error('Get available delivery persons error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching available delivery persons'
    });
  }
});

// @route   GET /api/delivery-persons/available-for-users
// @desc    Get available delivery persons (for users)
// @access  Private (User only)
router.get('/available-for-users', async (req, res) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'No token provided'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await require('../models/User').findById(decoded.userId);

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token or user not found'
      });
    }

    // Get available delivery persons (same logic as admin endpoint)
    const availableDeliveryPersons = await DeliveryPerson.findAvailable();
    
    console.log('Available delivery persons for users:', availableDeliveryPersons.length);
    
    res.json({
      success: true,
      data: availableDeliveryPersons
    });
  } catch (error) {
    console.error('Get available delivery persons for users error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching available delivery persons'
    });
  }
});

// @route   GET /api/delivery-persons/:id
// @desc    Get delivery person by ID
// @access  Private (Admin only)
router.get('/:id', verifyAdmin, async (req, res) => {
  try {
    const deliveryPerson = await DeliveryPerson.findById(req.params.id);
    
    if (!deliveryPerson || !deliveryPerson.isActive) {
      return res.status(404).json({
        success: false,
        message: 'Delivery person not found'
      });
    }

    res.json({
      success: true,
      data: deliveryPerson
    });
  } catch (error) {
    console.error('Get delivery person error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching delivery person'
    });
  }
});

// @route   POST /api/delivery-persons
// @desc    Create a new delivery person
// @access  Private (Admin only)
router.post('/', verifyAdmin, [
  body('name').trim().isLength({ min: 2, max: 50 }).withMessage('Name must be between 2 and 50 characters'),
  body('email').isEmail().withMessage('Please enter a valid email'),
  body('phone').matches(/^[0-9]{10}$/).withMessage('Please enter a valid 10-digit phone number'),
  body('vehicleType').isIn(['motorcycle', 'bicycle', 'car', 'van', 'scooter']).withMessage('Invalid vehicle type'),
  body('vehicleNumber').trim().isLength({ min: 1, max: 20 }).withMessage('Vehicle number is required'),
  body('licenseNumber').trim().isLength({ min: 1, max: 30 }).withMessage('License number is required')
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

    // Check if delivery person with this email already exists
    const existingDeliveryPerson = await DeliveryPerson.findOne({ email: req.body.email });
    if (existingDeliveryPerson) {
      return res.status(400).json({
        success: false,
        message: 'Delivery person with this email already exists'
      });
    }

    const deliveryPerson = new DeliveryPerson(req.body);
    await deliveryPerson.save();

    res.status(201).json({
      success: true,
      message: 'Delivery person created successfully',
      data: deliveryPerson
    });
  } catch (error) {
    console.error('Create delivery person error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error creating delivery person'
    });
  }
});

// @route   PUT /api/delivery-persons/:id
// @desc    Update delivery person
// @access  Private (Admin only)
router.put('/:id', verifyAdmin, [
  body('name').optional().trim().isLength({ min: 2, max: 50 }).withMessage('Name must be between 2 and 50 characters'),
  body('email').optional().isEmail().withMessage('Please enter a valid email'),
  body('phone').optional().matches(/^[0-9]{10}$/).withMessage('Please enter a valid 10-digit phone number'),
  body('vehicleType').optional().isIn(['motorcycle', 'bicycle', 'car', 'van', 'scooter']).withMessage('Invalid vehicle type'),
  body('vehicleNumber').optional().trim().isLength({ min: 1, max: 20 }).withMessage('Vehicle number is required'),
  body('licenseNumber').optional().trim().isLength({ min: 1, max: 30 }).withMessage('License number is required')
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

    // Check if email is being updated and if it already exists
    if (req.body.email) {
      const existingDeliveryPerson = await DeliveryPerson.findOne({ 
        email: req.body.email,
        _id: { $ne: req.params.id }
      });
      if (existingDeliveryPerson) {
        return res.status(400).json({
          success: false,
          message: 'Delivery person with this email already exists'
        });
      }
    }

    const deliveryPerson = await DeliveryPerson.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!deliveryPerson) {
      return res.status(404).json({
        success: false,
        message: 'Delivery person not found'
      });
    }

    res.json({
      success: true,
      message: 'Delivery person updated successfully',
      data: deliveryPerson
    });
  } catch (error) {
    console.error('Update delivery person error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating delivery person'
    });
  }
});

// @route   PUT /api/delivery-persons/:id/location
// @desc    Update delivery person location
// @access  Private (Admin only)
router.put('/:id/location', verifyAdmin, [
  body('latitude').isFloat().withMessage('Valid latitude is required'),
  body('longitude').isFloat().withMessage('Valid longitude is required')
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

    const deliveryPerson = await DeliveryPerson.findByIdAndUpdate(
      req.params.id,
      {
        currentLocation: {
          latitude: req.body.latitude,
          longitude: req.body.longitude,
          lastUpdated: new Date()
        }
      },
      { new: true }
    );

    if (!deliveryPerson) {
      return res.status(404).json({
        success: false,
        message: 'Delivery person not found'
      });
    }

    res.json({
      success: true,
      message: 'Location updated successfully',
      data: deliveryPerson
    });
  } catch (error) {
    console.error('Update location error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating location'
    });
  }
});

// @route   PUT /api/delivery-persons/:id/availability
// @desc    Update delivery person availability
// @access  Private (Admin only)
router.put('/:id/availability', verifyAdmin, [
  body('isAvailable').isBoolean().withMessage('Availability status is required')
], async (req, res) => {
  try {
    const deliveryPerson = await DeliveryPerson.findByIdAndUpdate(
      req.params.id,
      { isAvailable: req.body.isAvailable },
      { new: true }
    );

    if (!deliveryPerson) {
      return res.status(404).json({
        success: false,
        message: 'Delivery person not found'
      });
    }

    res.json({
      success: true,
      message: 'Availability updated successfully',
      data: deliveryPerson
    });
  } catch (error) {
    console.error('Update availability error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating availability'
    });
  }
});

// @route   DELETE /api/delivery-persons/:id
// @desc    Delete delivery person (soft delete)
// @access  Private (Admin only)
router.delete('/:id', verifyAdmin, async (req, res) => {
  try {
    const deliveryPerson = await DeliveryPerson.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );

    if (!deliveryPerson) {
      return res.status(404).json({
        success: false,
        message: 'Delivery person not found'
      });
    }

    res.json({
      success: true,
      message: 'Delivery person deleted successfully'
    });
  } catch (error) {
    console.error('Delete delivery person error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error deleting delivery person'
    });
  }
});

module.exports = router;
