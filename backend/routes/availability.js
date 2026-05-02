const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const Availability = require('../models/Availability');
const User = require('../models/User');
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
    const User = require('../models/User');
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

// @route   POST /api/availability
// @desc    Create availability schedule
// @access  Private (Delivery person only)
router.post('/', verifyUser, [
  body('date').isISO8601().withMessage('Valid date is required'),
  body('shifts').isArray({ min: 1 }).withMessage('At least one shift is required'),
  body('shifts.*.startTime').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Valid start time is required'),
  body('shifts.*.endTime').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Valid end time is required')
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

    if (!req.user.isDeliveryPerson) {
      return res.status(403).json({
        success: false,
        message: 'Only delivery persons can set availability'
      });
    }

    const { date, shifts, recurring, recurringPattern, preferences } = req.body;

    // Check if availability already exists for this date
    const existingAvailability = await Availability.findOne({
      deliveryPerson: req.user._id,
      date: new Date(date).setHours(0, 0, 0, 0)
    });

    if (existingAvailability) {
      return res.status(400).json({
        success: false,
        message: 'Availability already exists for this date'
      });
    }

    const availability = new Availability({
      deliveryPerson: req.user._id,
      date: new Date(date).setHours(0, 0, 0, 0),
      shifts,
      recurring: recurring || false,
      recurringPattern: recurringPattern || {},
      preferences: preferences || {}
    });

    await availability.save();

    res.status(201).json({
      success: true,
      message: 'Availability created successfully',
      data: availability
    });
  } catch (error) {
    console.error('Create availability error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error creating availability'
    });
  }
});

// @route   GET /api/availability
// @desc    Get availability for a delivery person
// @access  Private (Delivery person only)
router.get('/', verifyUser, async (req, res) => {
  try {
    if (!req.user.isDeliveryPerson) {
      return res.status(403).json({
        success: false,
        message: 'Only delivery persons can view availability'
      });
    }

    const { startDate, endDate, page = 1, limit = 10 } = req.query;
    
    let query = { deliveryPerson: req.user._id, isActive: true };
    
    if (startDate && endDate) {
      query.date = {
        $gte: new Date(startDate).setHours(0, 0, 0, 0),
        $lte: new Date(endDate).setHours(23, 59, 59, 999)
      };
    }

    const availabilities = await Availability.find(query)
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .sort({ date: 1 });

    const total = await Availability.countDocuments(query);

    res.json({
      success: true,
      data: {
        availabilities,
        pagination: {
          current: page,
          pages: Math.ceil(total / limit),
          total
        }
      }
    });
  } catch (error) {
    console.error('Get availability error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching availability'
    });
  }
});

// @route   PUT /api/availability/:id
// @desc    Update availability
// @access  Private (Delivery person only)
router.put('/:id', verifyUser, [
  body('shifts').optional().isArray().withMessage('Shifts must be an array'),
  body('preferences').optional().isObject().withMessage('Preferences must be an object')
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

    if (!req.user.isDeliveryPerson) {
      return res.status(403).json({
        success: false,
        message: 'Only delivery persons can update availability'
      });
    }

    const availability = await Availability.findById(req.params.id);
    
    if (!availability) {
      return res.status(404).json({
        success: false,
        message: 'Availability not found'
      });
    }

    if (availability.deliveryPerson.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You can only update your own availability'
      });
    }

    const { shifts, preferences, isActive } = req.body;
    
    if (shifts) availability.shifts = shifts;
    if (preferences) availability.preferences = preferences;
    if (isActive !== undefined) availability.isActive = isActive;

    await availability.save();

    res.json({
      success: true,
      message: 'Availability updated successfully',
      data: availability
    });
  } catch (error) {
    console.error('Update availability error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating availability'
    });
  }
});

// @route   DELETE /api/availability/:id
// @desc    Delete availability
// @access  Private (Delivery person only)
router.delete('/:id', verifyUser, async (req, res) => {
  try {
    if (!req.user.isDeliveryPerson) {
      return res.status(403).json({
        success: false,
        message: 'Only delivery persons can delete availability'
      });
    }

    const availability = await Availability.findById(req.params.id);
    
    if (!availability) {
      return res.status(404).json({
        success: false,
        message: 'Availability not found'
      });
    }

    if (availability.deliveryPerson.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You can only delete your own availability'
      });
    }

    await Availability.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Availability deleted successfully'
    });
  } catch (error) {
    console.error('Delete availability error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error deleting availability'
    });
  }
});

// @route   GET /api/availability/calendar
// @desc    Get availability calendar
// @access  Private (Delivery person only)
router.get('/calendar', verifyUser, async (req, res) => {
  try {
    if (!req.user.isDeliveryPerson) {
      return res.status(403).json({
        success: false,
        message: 'Only delivery persons can view calendar'
      });
    }

    const { startDate, endDate } = req.query;
    
    if (!startDate || !endDate) {
      return res.status(400).json({
        success: false,
        message: 'Start date and end date are required'
      });
    }

    const calendar = await Availability.getAvailabilityCalendar(
      req.user._id,
      startDate,
      endDate
    );

    res.json({
      success: true,
      data: calendar
    });
  } catch (error) {
    console.error('Get calendar error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching calendar'
    });
  }
});

// @route   GET /api/availability/available
// @desc    Find available delivery persons for a specific time
// @access  Public
router.get('/available', async (req, res) => {
  try {
    const { date, time, area } = req.query;
    
    if (!date || !time) {
      return res.status(400).json({
        success: false,
        message: 'Date and time are required'
      });
    }

    const availablePersons = await Availability.findAvailableDeliveryPersons(
      date,
      time,
      area
    );

    res.json({
      success: true,
      data: availablePersons
    });
  } catch (error) {
    console.error('Find available delivery persons error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error finding available delivery persons'
    });
  }
});

// @route   POST /api/availability/exception
// @desc    Add exception to availability (e.g., sick day)
// @access  Private (Delivery person only)
router.post('/exception', verifyUser, [
  body('date').isISO8601().withMessage('Valid date is required'),
  body('isAvailable').isBoolean().withMessage('Availability status is required'),
  body('reason').optional().isString().withMessage('Reason must be a string')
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

    if (!req.user.isDeliveryPerson) {
      return res.status(403).json({
        success: false,
        message: 'Only delivery persons can add exceptions'
      });
    }

    const { date, isAvailable, reason } = req.body;
    const targetDate = new Date(date).setHours(0, 0, 0, 0);

    // Find or create availability for this date
    let availability = await Availability.findOne({
      deliveryPerson: req.user._id,
      date: targetDate
    });

    if (!availability) {
      // Create a new availability with just the exception
      availability = new Availability({
        deliveryPerson: req.user._id,
        date: targetDate,
        shifts: [{
          startTime: '00:00',
          endTime: '23:59',
          maxDeliveries: isAvailable ? 3 : 0,
          isAvailable
        }],
        exceptions: [{
          date: targetDate,
          isAvailable,
          reason: reason || ''
        }]
      });
    } else {
      // Add exception to existing availability
      availability.exceptions.push({
        date: targetDate,
        isAvailable,
        reason: reason || ''
      });
    }

    await availability.save();

    res.json({
      success: true,
      message: 'Exception added successfully',
      data: availability
    });
  } catch (error) {
    console.error('Add exception error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error adding exception'
    });
  }
});

module.exports = router;
