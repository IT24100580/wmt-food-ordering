const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const Earnings = require('../models/Earnings');
const Order = require('../models/Order');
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

// @route   GET /api/earnings
// @desc    Get earnings for a delivery person
// @access  Private (Delivery person only)
router.get('/', verifyUser, async (req, res) => {
  try {
    if (!req.user.isDeliveryPerson) {
      return res.status(403).json({
        success: false,
        message: 'Only delivery persons can view earnings'
      });
    }

    const { startDate, endDate, page = 1, limit = 10, type, status } = req.query;
    
    let query = { deliveryPerson: req.user._id };
    
    if (startDate && endDate) {
      query.date = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }
    
    if (type) query.type = type;
    if (status) query.status = status;

    const earnings = await Earnings.find(query)
      .populate('order', 'totalPrice createdAt')
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .sort({ date: -1 });

    const total = await Earnings.countDocuments(query);

    res.json({
      success: true,
      data: {
        earnings,
        pagination: {
          current: page,
          pages: Math.ceil(total / limit),
          total
        }
      }
    });
  } catch (error) {
    console.error('Get earnings error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching earnings'
    });
  }
});

// @route   GET /api/earnings/summary
// @desc    Get earnings summary for a delivery person
// @access  Private (Delivery person only)
router.get('/summary', verifyUser, async (req, res) => {
  try {
    if (!req.user.isDeliveryPerson) {
      return res.status(403).json({
        success: false,
        message: 'Only delivery persons can view earnings summary'
      });
    }

    const { startDate, endDate } = req.query;
    
    // Default to current month if no dates provided
    const now = new Date();
    const defaultStartDate = new Date(now.getFullYear(), now.getMonth(), 1);
    const defaultEndDate = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    
    const summary = await Earnings.getEarningsSummary(
      req.user._id,
      startDate || defaultStartDate,
      endDate || defaultEndDate
    );

    res.json({
      success: true,
      data: summary
    });
  } catch (error) {
    console.error('Get earnings summary error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching earnings summary'
    });
  }
});

// @route   GET /api/earnings/daily
// @desc    Get daily earnings for a delivery person
// @access  Private (Delivery person only)
router.get('/daily', verifyUser, async (req, res) => {
  try {
    if (!req.user.isDeliveryPerson) {
      return res.status(403).json({
        success: false,
        message: 'Only delivery persons can view daily earnings'
      });
    }

    const { startDate, endDate } = req.query;
    
    // Default to last 30 days if no dates provided
    const now = new Date();
    const defaultStartDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const defaultEndDate = now;
    
    const dailyEarnings = await Earnings.getDailyEarnings(
      req.user._id,
      startDate || defaultStartDate,
      endDate || defaultEndDate
    );

    res.json({
      success: true,
      data: dailyEarnings
    });
  } catch (error) {
    console.error('Get daily earnings error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching daily earnings'
    });
  }
});

// @route   GET /api/earnings/weekly
// @desc    Get weekly earnings trend for a delivery person
// @access  Private (Delivery person only)
router.get('/weekly', verifyUser, async (req, res) => {
  try {
    if (!req.user.isDeliveryPerson) {
      return res.status(403).json({
        success: false,
        message: 'Only delivery persons can view weekly earnings'
      });
    }

    const { weeks = 8 } = req.query;
    
    const weeklyEarnings = await Earnings.getWeeklyEarnings(req.user._id, parseInt(weeks));

    res.json({
      success: true,
      data: weeklyEarnings
    });
  } catch (error) {
    console.error('Get weekly earnings error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching weekly earnings'
    });
  }
});

// @route   GET /api/earnings/by-type
// @desc    Get earnings breakdown by type
// @access  Private (Delivery person only)
router.get('/by-type', verifyUser, async (req, res) => {
  try {
    if (!req.user.isDeliveryPerson) {
      return res.status(403).json({
        success: false,
        message: 'Only delivery persons can view earnings by type'
      });
    }

    const { startDate, endDate } = req.query;
    
    // Default to current month if no dates provided
    const now = new Date();
    const defaultStartDate = new Date(now.getFullYear(), now.getMonth(), 1);
    const defaultEndDate = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    
    const earningsByType = await Earnings.getEarningsByType(
      req.user._id,
      startDate || defaultStartDate,
      endDate || defaultEndDate
    );

    res.json({
      success: true,
      data: earningsByType
    });
  } catch (error) {
    console.error('Get earnings by type error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching earnings by type'
    });
  }
});

// @route   GET /api/earnings/payment-status
// @desc    Get payment status summary
// @access  Private (Delivery person only)
router.get('/payment-status', verifyUser, async (req, res) => {
  try {
    if (!req.user.isDeliveryPerson) {
      return res.status(403).json({
        success: false,
        message: 'Only delivery persons can view payment status'
      });
    }

    const statusSummary = await Earnings.getPaymentStatusSummary(req.user._id);

    res.json({
      success: true,
      data: statusSummary
    });
  } catch (error) {
    console.error('Get payment status error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching payment status'
    });
  }
});

// @route   POST /api/earnings
// @desc    Create earnings record (typically called when order is completed)
// @access  Private (System/Admin only)
router.post('/', verifyUser, [
  body('orderId').isMongoId().withMessage('Valid order ID is required'),
  body('deliveryPersonId').isMongoId().withMessage('Valid delivery person ID is required'),
  body('amount').isNumeric().withMessage('Amount must be numeric'),
  body('type').isIn(['delivery_fee', 'tip', 'bonus', 'penalty', 'adjustment']).withMessage('Valid earnings type is required')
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

    // Only admin users can create earnings records
    if (!req.user.isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Only admin users can create earnings records'
      });
    }

    const { orderId, deliveryPersonId, amount, type, description, commissionRate, baseAmount } = req.body;

    // Verify order exists and has delivery person
    const order = await Order.findById(orderId);
    if (!order || !order.deliveryPerson) {
      return res.status(404).json({
        success: false,
        message: 'Order not found or has no delivery person'
      });
    }

    // Verify delivery person exists and is active
    const deliveryPerson = await User.findById(deliveryPersonId);
    if (!deliveryPerson || !deliveryPerson.isDeliveryPerson || !deliveryPerson.isActive) {
      return res.status(404).json({
        success: false,
        message: 'Delivery person not found or inactive'
      });
    }

    const earnings = new Earnings({
      deliveryPerson: deliveryPersonId,
      order: orderId,
      amount,
      type,
      description,
      date: new Date(),
      commissionRate: commissionRate || 0.10,
      baseAmount: baseAmount || amount,
      metadata: {
        deliveryDistance: order.deliveryDistance || 0,
        orderValue: order.totalPrice,
        peakHour: order.isPeakHour || false
      }
    });

    await earnings.save();

    // Update delivery person's earnings in their profile
    await deliveryPerson.updateEarnings(amount);

    res.status(201).json({
      success: true,
      message: 'Earnings record created successfully',
      data: earnings
    });
  } catch (error) {
    console.error('Create earnings error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error creating earnings record'
    });
  }
});

// @route   PUT /api/earnings/:id/mark-paid
// @desc    Mark earnings as paid
// @access  Private (Admin only)
router.put('/:id/mark-paid', verifyUser, [
  body('paymentMethod').isIn(['cash', 'bank_transfer', 'digital_wallet', 'check']).withMessage('Valid payment method is required')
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

    // Only admin users can mark earnings as paid
    if (!req.user.isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Only admin users can mark earnings as paid'
      });
    }

    const earnings = await Earnings.findById(req.params.id);
    
    if (!earnings) {
      return res.status(404).json({
        success: false,
        message: 'Earnings record not found'
      });
    }

    await earnings.markAsPaid(req.body.paymentMethod);

    res.json({
      success: true,
      message: 'Earnings marked as paid successfully',
      data: earnings
    });
  } catch (error) {
    console.error('Mark earnings as paid error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error marking earnings as paid'
    });
  }
});

// @route   PUT /api/earnings/:id/adjustment
// @desc    Add adjustment to earnings
// @access  Private (Admin only)
router.put('/:id/adjustment', verifyUser, [
  body('type').isIn(['bonus', 'penalty', 'fee', 'refund']).withMessage('Valid adjustment type is required'),
  body('amount').isNumeric().withMessage('Amount must be numeric'),
  body('reason').trim().isLength({ min: 1, max: 200 }).withMessage('Reason is required and must be between 1 and 200 characters')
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

    // Only admin users can add adjustments
    if (!req.user.isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Only admin users can add adjustments'
      });
    }

    const earnings = await Earnings.findById(req.params.id);
    
    if (!earnings) {
      return res.status(404).json({
        success: false,
        message: 'Earnings record not found'
      });
    }

    await earnings.addAdjustment(req.body.type, parseFloat(req.body.amount), req.body.reason);

    res.json({
      success: true,
      message: 'Adjustment added successfully',
      data: earnings
    });
  } catch (error) {
    console.error('Add adjustment error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error adding adjustment'
    });
  }
});

module.exports = router;
