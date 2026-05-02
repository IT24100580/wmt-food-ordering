const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const Reservation = require('../models/Reservation');
const User = require('../models/User');
const Restaurant = require('../models/Restaurant');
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

    if (!adminUser || !adminUser.isActive || !adminUser.hasPermission('reservations')) {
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

// @route   GET /api/reservations
// @desc    Get all reservations (admin) or user reservations (user)
// @access  Private
router.get('/', async (req, res) => {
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

    let reservations;
    
    if (admin && admin.isActive && admin.hasPermission('reservations')) {
      // Admin can see all reservations
      const { page = 1, limit = 10, status, restaurant, date } = req.query;
      let query = {};
      
      if (status) {
        query.status = status;
      }
      
      if (restaurant) {
        query.restaurant = restaurant;
      }
      
      if (date) {
        const startDate = new Date(date);
        const endDate = new Date(date);
        endDate.setDate(endDate.getDate() + 1);
        query.date = { $gte: startDate, $lt: endDate };
      }
      
      reservations = await Reservation.find(query)
        .populate('user', 'name email phone')
        .populate('restaurant', 'name address phone')
        .limit(limit * 1)
        .skip((page - 1) * limit)
        .sort({ date: 1, time: 1 });

      const total = await Reservation.countDocuments(query);

      return res.json({
        success: true,
        data: {
          reservations,
          pagination: {
            current: page,
            pages: Math.ceil(total / limit),
            total
          }
        }
      });
    } else if (user && user.isActive) {
      // User can only see their own reservations
      reservations = await Reservation.find({ user: user._id })
        .populate('restaurant', 'name address phone')
        .sort({ date: 1, time: 1 });

      return res.json({
        success: true,
        data: reservations
      });
    } else {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized access'
      });
    }
  } catch (error) {
    console.error('Get reservations error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching reservations'
    });
  }
});

// @route   GET /api/reservations/available-slots
// @desc    Get available reservation slots for a restaurant
// @access  Public
router.get('/available-slots', async (req, res) => {
  try {
    const { restaurantId, date } = req.query;
    
    if (!restaurantId || !date) {
      return res.status(400).json({
        success: false,
        message: 'Restaurant ID and date are required'
      });
    }

    // Check if restaurant exists
    const restaurant = await Restaurant.findById(restaurantId);
    if (!restaurant) {
      return res.status(404).json({
        success: false,
        message: 'Restaurant not found'
      });
    }

    // Generate time slots (every 30 minutes from 11:00 AM to 10:00 PM)
    const timeSlots = [];
    const startTime = new Date();
    startTime.setHours(11, 0, 0, 0);
    const endTime = new Date();
    endTime.setHours(22, 0, 0, 0);

    while (startTime <= endTime) {
      const timeString = startTime.toTimeString().slice(0, 5);
      const slotDateTime = new Date(date);
      slotDateTime.setHours(startTime.getHours(), startTime.getMinutes(), 0, 0);
      
      // Check if slot is available (max 3 reservations per 30-minute slot)
      const existingReservations = await Reservation.countDocuments({
        restaurant: restaurantId,
        date: new Date(date),
        time: slotDateTime,
        status: { $in: ['pending', 'confirmed'] }
      });
      
      timeSlots.push({
        time: timeString,
        available: existingReservations < 3,
        bookedCount: existingReservations
      });
      
      startTime.setMinutes(startTime.getMinutes() + 30);
    }

    res.json({
      success: true,
      data: timeSlots
    });
  } catch (error) {
    console.error('Get available slots error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching available slots'
    });
  }
});

// @route   GET /api/reservations/:id
// @desc    Get reservation by ID
// @access  Private
router.get('/:id', async (req, res) => {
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

    let reservation;
    
    if (admin && admin.isActive && admin.hasPermission('reservations')) {
      // Admin can see any reservation
      reservation = await Reservation.findById(req.params.id)
        .populate('user', 'name email phone address')
        .populate('restaurant', 'name address phone');
    } else if (user && user.isActive) {
      // User can only see their own reservations
      reservation = await Reservation.findOne({ _id: req.params.id, user: user._id })
        .populate('restaurant', 'name address phone');
    } else {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized access'
      });
    }

    if (!reservation) {
      return res.status(404).json({
        success: false,
        message: 'Reservation not found'
      });
    }

    res.json({
      success: true,
      data: reservation
    });
  } catch (error) {
    console.error('Get reservation error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching reservation'
    });
  }
});

// @route   POST /api/reservations
// @desc    Create a new reservation
// @access  Private (User only)
router.post('/', verifyUser, [
  body('restaurant').isMongoId().withMessage('Valid restaurant ID is required'),
  body('date').isISO8601().withMessage('Valid date is required'),
  body('time').isISO8601().withMessage('Valid time is required'),
  body('guests').isInt({ min: 1, max: 10 }).withMessage('Number of guests must be between 1 and 10'),
  body('contactPhone').matches(/^\d{10,15}$/).withMessage('Valid contact phone number is required'),
  body('specialRequests').optional().isLength({ max: 500 }).withMessage('Special requests cannot exceed 500 characters')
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

    const { restaurant, date, time, guests, specialRequests, contactPhone, occasion } = req.body;

    // Check if restaurant exists
    const restaurantDoc = await Restaurant.findById(restaurant);
    if (!restaurantDoc) {
      return res.status(400).json({
        success: false,
        message: 'Restaurant not found'
      });
    }

    // Check if reservation date is in the future
    const reservationDateTime = new Date(date);
    const reservationTime = new Date(time);
    reservationDateTime.setHours(reservationTime.getHours(), reservationTime.getMinutes(), 0, 0);
    
    if (reservationDateTime <= new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Reservation date and time must be in the future'
      });
    }

    // Check if slot is available
    const existingReservations = await Reservation.countDocuments({
      restaurant,
      date: new Date(date),
      time: reservationDateTime,
      status: { $in: ['pending', 'confirmed'] }
    });

    if (existingReservations >= 3) {
      return res.status(400).json({
        success: false,
        message: 'This time slot is fully booked. Please choose a different time.'
      });
    }

    // Create reservation
    const reservation = new Reservation({
      user: req.user._id,
      restaurant,
      date: new Date(date),
      time: reservationDateTime,
      guests,
      specialRequests,
      contactPhone,
      occasion
    });

    await reservation.save();

    const populatedReservation = await Reservation.findById(reservation._id)
      .populate('restaurant', 'name address phone');

    res.status(201).json({
      success: true,
      message: 'Reservation created successfully',
      data: populatedReservation
    });
  } catch (error) {
    console.error('Create reservation error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error creating reservation'
    });
  }
});

// @route   PUT /api/reservations/:id/status
// @desc    Update reservation status
// @access  Private (Admin only)
router.put('/:id/status', verifyAdmin, [
  body('status').isIn(['pending', 'confirmed', 'cancelled', 'completed']).withMessage('Valid status is required')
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

    const { status } = req.body;

    const reservation = await Reservation.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    ).populate('user', 'name email')
     .populate('restaurant', 'name address phone');

    if (!reservation) {
      return res.status(404).json({
        success: false,
        message: 'Reservation not found'
      });
    }

    res.json({
      success: true,
      message: 'Reservation status updated successfully',
      data: reservation
    });
  } catch (error) {
    console.error('Update reservation status error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating reservation status'
    });
  }
});

// @route   DELETE /api/reservations/:id
// @desc    Cancel reservation
// @access  Private (User only)
router.delete('/:id', verifyUser, async (req, res) => {
  try {
    const reservation = await Reservation.findOne({ 
      _id: req.params.id, 
      user: req.user._id,
      status: { $in: ['pending', 'confirmed'] }
    });

    if (!reservation) {
      return res.status(404).json({
        success: false,
        message: 'Reservation not found or cannot be cancelled'
      });
    }

    reservation.status = 'cancelled';
    await reservation.save();

    res.json({
      success: true,
      message: 'Reservation cancelled successfully'
    });
  } catch (error) {
    console.error('Cancel reservation error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error cancelling reservation'
    });
  }
});

module.exports = router;
