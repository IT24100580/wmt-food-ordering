const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const TableReservation = require('../models/TableReservation');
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

// @route   GET /api/table-reservations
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

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (jwtError) {
      console.error('JWT verification error:', jwtError.message);
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired token'
      });
    }
    
    const { page = 1, limit = 10, status, date, restaurant } = req.query;
    
    let query = {};
    
    // Check if it's admin or user token
    if (decoded.adminId) {
      // Admin token - can see all reservations
      if (status) query.status = status;
      if (restaurant) query.restaurant = restaurant;
      if (date) {
        const startDate = new Date(date);
        const endDate = new Date(date);
        endDate.setDate(endDate.getDate() + 1);
        query.reservationDate = { $gte: startDate, $lt: endDate };
      }
    } else {
      // User token - can only see their own reservations
      query.user = decoded.userId;
      if (status) query.status = status;
    }
    
    const reservations = await TableReservation.find(query)
      .populate('user', 'name email phone')
      .populate('restaurant', 'name cuisine address phone')
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .sort({ reservationDate: 1, reservationTime: 1 });

    const total = await TableReservation.countDocuments(query);

    res.json({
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
  } catch (error) {
    console.error('Get reservations error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching reservations'
    });
  }
});

// @route   GET /api/table-reservations/:id
// @desc    Get reservation by ID
// @access  Private
router.get('/:id', async (req, res) => {
  try {
    const reservation = await TableReservation.findById(req.params.id)
      .populate('user', 'name email phone')
      .populate('restaurant', 'name cuisine address phone');
    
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

// @route   POST /api/table-reservations
// @desc    Create a new reservation
// @access  Private (User and Admin)
router.post('/', [
  body('customerName').trim().isLength({ min: 2, max: 50 }).withMessage('Customer name must be between 2 and 50 characters'),
  body('customerPhone').matches(/^[0-9]{10}$/).withMessage('Please enter a valid 10-digit phone number'),
  body('customerEmail').optional().isEmail().withMessage('Please enter a valid email'),
  body('restaurant').isMongoId().withMessage('Valid restaurant ID is required'),
  body('tableNumber').trim().isLength({ min: 1 }).withMessage('Table number is required'),
  body('partySize').isInt({ min: 1, max: 20 }).withMessage('Party size must be between 1 and 20'),
  body('reservationDate').isISO8601().withMessage('Valid reservation date is required'),
  body('reservationTime').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Valid time in HH:MM format is required'),
  body('duration').optional().isInt({ min: 30, max: 240 }).withMessage('Duration must be between 30 and 240 minutes'),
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

    const token = req.header('Authorization')?.replace('Bearer ', '');
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Check if time slot is available
    const isAvailable = await TableReservation.isTimeSlotAvailable(
      req.body.restaurant,
      req.body.reservationDate,
      req.body.reservationTime,
      req.body.tableNumber
    );
    
    if (!isAvailable) {
      return res.status(400).json({
        success: false,
        message: 'This time slot is already booked for the selected table'
      });
    }

    // Set user based on token type
    let userId;
    if (decoded.adminId) {
      // Admin making reservation for someone
      userId = req.body.user || decoded.adminId;
    } else {
      // User making their own reservation
      userId = decoded.userId;
    }

    const reservation = new TableReservation({
      ...req.body,
      user: userId
    });
    
    await reservation.save();

    res.status(201).json({
      success: true,
      message: 'Reservation created successfully',
      data: reservation
    });
  } catch (error) {
    console.error('Create reservation error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error creating reservation'
    });
  }
});

// @route   PUT /api/table-reservations/:id
// @desc    Update reservation
// @access  Private (Admin only)
router.put('/:id', verifyAdmin, [
  body('customerName').optional().trim().isLength({ min: 2, max: 50 }).withMessage('Customer name must be between 2 and 50 characters'),
  body('customerPhone').optional().matches(/^[0-9]{10}$/).withMessage('Please enter a valid 10-digit phone number'),
  body('customerEmail').optional().isEmail().withMessage('Please enter a valid email'),
  body('partySize').optional().isInt({ min: 1, max: 20 }).withMessage('Party size must be between 1 and 20'),
  body('reservationDate').optional().isISO8601().withMessage('Valid reservation date is required'),
  body('reservationTime').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Valid time in HH:MM format is required'),
  body('duration').optional().isInt({ min: 30, max: 240 }).withMessage('Duration must be between 30 and 240 minutes'),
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

    const reservation = await TableReservation.findById(req.params.id);
    
    if (!reservation) {
      return res.status(404).json({
        success: false,
        message: 'Reservation not found'
      });
    }

    // If changing date/time/table, check availability
    if (req.body.reservationDate || req.body.reservationTime || req.body.tableNumber) {
      const newDate = req.body.reservationDate || reservation.reservationDate;
      const newTime = req.body.reservationTime || reservation.reservationTime;
      const newTable = req.body.tableNumber || reservation.tableNumber;
      
      const isAvailable = await TableReservation.isTimeSlotAvailable(
        reservation.restaurant,
        newDate,
        newTime,
        newTable,
        reservation._id
      );
      
      if (!isAvailable) {
        return res.status(400).json({
          success: false,
          message: 'This time slot is already booked for the selected table'
        });
      }
    }

    const updatedReservation = await TableReservation.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate('user', 'name email phone')
     .populate('restaurant', 'name cuisine address phone');

    res.json({
      success: true,
      message: 'Reservation updated successfully',
      data: updatedReservation
    });
  } catch (error) {
    console.error('Update reservation error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating reservation'
    });
  }
});

// @route   PUT /api/table-reservations/:id/confirm
// @desc    Confirm reservation
// @access  Private (Admin only)
router.put('/:id/confirm', verifyAdmin, async (req, res) => {
  try {
    const reservation = await TableReservation.findById(req.params.id);
    
    if (!reservation) {
      return res.status(404).json({
        success: false,
        message: 'Reservation not found'
      });
    }

    await reservation.confirm();
    
    res.json({
      success: true,
      message: 'Reservation confirmed successfully',
      data: reservation
    });
  } catch (error) {
    console.error('Confirm reservation error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error confirming reservation'
    });
  }
});

// @route   PUT /api/table-reservations/:id/seat
// @desc    Seat reservation (mark as seated)
// @access  Private (Admin only)
router.put('/:id/seat', verifyAdmin, async (req, res) => {
  try {
    const reservation = await TableReservation.findById(req.params.id);
    
    if (!reservation) {
      return res.status(404).json({
        success: false,
        message: 'Reservation not found'
      });
    }

    await reservation.seat();
    
    res.json({
      success: true,
      message: 'Reservation seated successfully',
      data: reservation
    });
  } catch (error) {
    console.error('Seat reservation error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error seating reservation'
    });
  }
});

// @route   PUT /api/table-reservations/:id/complete
// @desc    Complete reservation
// @access  Private (Admin only)
router.put('/:id/complete', verifyAdmin, async (req, res) => {
  try {
    const reservation = await TableReservation.findById(req.params.id);
    
    if (!reservation) {
      return res.status(404).json({
        success: false,
        message: 'Reservation not found'
      });
    }

    await reservation.complete();
    
    res.json({
      success: true,
      message: 'Reservation completed successfully',
      data: reservation
    });
  } catch (error) {
    console.error('Complete reservation error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error completing reservation'
    });
  }
});

// @route   PUT /api/table-reservations/:id/cancel
// @desc    Cancel reservation
// @access  Private (User and Admin)
router.put('/:id/cancel', [
  body('reason').optional().isLength({ max: 200 }).withMessage('Cancellation reason cannot exceed 200 characters')
], async (req, res) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    const reservation = await TableReservation.findById(req.params.id);
    
    if (!reservation) {
      return res.status(404).json({
        success: false,
        message: 'Reservation not found'
      });
    }

    // Check if user can cancel this reservation
    if (decoded.userId && reservation.user.toString() !== decoded.userId) {
      return res.status(403).json({
        success: false,
        message: 'You can only cancel your own reservations'
      });
    }

    const cancelledBy = decoded.adminId ? 'restaurant' : 'user';
    await reservation.cancel(req.body.reason, cancelledBy);
    
    res.json({
      success: true,
      message: 'Reservation cancelled successfully',
      data: reservation
    });
  } catch (error) {
    console.error('Cancel reservation error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error cancelling reservation'
    });
  }
});

// @route   GET /api/table-reservations/available-tables
// @desc    Get available tables for a specific date and time
// @access  Private
router.get('/available-tables', async (req, res) => {
  try {
    const { restaurant, date, time, partySize } = req.query;
    
    if (!restaurant || !date || !time) {
      return res.status(400).json({
        success: false,
        message: 'Restaurant, date, and time are required'
      });
    }

    const availableTables = await TableReservation.getAvailableTables(
      restaurant,
      date,
      time,
      parseInt(partySize) || 1
    );

    res.json({
      success: true,
      data: availableTables
    });
  } catch (error) {
    console.error('Get available tables error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching available tables'
    });
  }
});

// @route   DELETE /api/table-reservations/:id
// @desc    Delete reservation (admin only)
// @access  Private (Admin only)
router.delete('/:id', verifyAdmin, async (req, res) => {
  try {
    const reservation = await TableReservation.findByIdAndDelete(req.params.id);
    
    if (!reservation) {
      return res.status(404).json({
        success: false,
        message: 'Reservation not found'
      });
    }

    res.json({
      success: false,
      message: 'Reservation deleted successfully'
    });
  } catch (error) {
    console.error('Delete reservation error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error deleting reservation'
    });
  }
});

module.exports = router;
