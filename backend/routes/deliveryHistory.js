const express = require('express');
const jwt = require('jsonwebtoken');
const DeliveryHistory = require('../models/DeliveryHistory');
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

// @route   GET /api/delivery-history/delivery-person
// @desc    Get delivery history for a delivery person
// @access  Private (Delivery person only)
router.get('/delivery-person', verifyUser, async (req, res) => {
  try {
    if (!req.user.isDeliveryPerson) {
      return res.status(403).json({
        success: false,
        message: 'Only delivery persons can view delivery history'
      });
    }

    const {
      page = 1,
      limit = 20,
      startDate,
      endDate,
      status,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    const result = await DeliveryHistory.getDeliveryPersonHistory(req.user._id, {
      page: parseInt(page),
      limit: parseInt(limit),
      startDate,
      endDate,
      status,
      sortBy,
      sortOrder
    });

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Get delivery person history error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching delivery history'
    });
  }
});

// @route   GET /api/delivery-history/customer
// @desc    Get delivery history for a customer
// @access  Private (User only)
router.get('/customer', verifyUser, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      startDate,
      endDate,
      status,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    const result = await DeliveryHistory.getCustomerDeliveryHistory(req.user._id, {
      page: parseInt(page),
      limit: parseInt(limit),
      startDate,
      endDate,
      status,
      sortBy,
      sortOrder
    });

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Get customer delivery history error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching delivery history'
    });
  }
});

// @route   GET /api/delivery-history/performance
// @desc    Get delivery performance metrics
// @access  Private (Delivery person only)
router.get('/performance', verifyUser, async (req, res) => {
  try {
    if (!req.user.isDeliveryPerson) {
      return res.status(403).json({
        success: false,
        message: 'Only delivery persons can view performance metrics'
      });
    }

    const { period = 'month' } = req.query;

    const metrics = await DeliveryHistory.getPerformanceMetrics(req.user._id, period);

    res.json({
      success: true,
      data: metrics
    });
  } catch (error) {
    console.error('Get performance metrics error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching performance metrics'
    });
  }
});

// @route   GET /api/delivery-history/:id
// @desc    Get specific delivery history record
// @access  Private (User only)
router.get('/:id', verifyUser, async (req, res) => {
  try {
    const deliveryHistory = await DeliveryHistory.findById(req.params.id)
      .populate('deliveryPerson', 'name phone deliveryProfile')
      .populate('customer', 'name email phone')
      .populate('restaurant', 'name cuisine address')
      .populate('order', 'totalPrice orderType items');

    if (!deliveryHistory) {
      return res.status(404).json({
        success: false,
        message: 'Delivery history not found'
      });
    }

    // Check if user is authorized to view this delivery history
    const isAuthorized = 
      deliveryHistory.deliveryPerson._id.toString() === req.user._id.toString() ||
      deliveryHistory.customer._id.toString() === req.user._id.toString() ||
      req.user.isAdmin;

    if (!isAuthorized) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to view this delivery history'
      });
    }

    res.json({
      success: true,
      data: deliveryHistory
    });
  } catch (error) {
    console.error('Get delivery history error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching delivery history'
    });
  }
});

// @route   POST /api/delivery-history
// @desc    Create delivery history record (System only)
// @access  Private (System/Admin only)
router.post('/', verifyUser, async (req, res) => {
  try {
    // Only admin users can create delivery history records
    if (!req.user.isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Only admin users can create delivery history records'
      });
    }

    const {
      deliveryPerson,
      order,
      customer,
      restaurant,
      status,
      pickupDetails,
      deliveryDetails,
      earnings,
      metadata
    } = req.body;

    const deliveryHistory = new DeliveryHistory({
      deliveryPerson,
      order,
      customer,
      restaurant,
      status,
      pickupDetails,
      deliveryDetails,
      earnings,
      metadata,
      timeline: [{
        status: 'assigned',
        timestamp: new Date(),
        metadata: { assignedBy: req.user._id }
      }]
    });

    await deliveryHistory.save();

    res.status(201).json({
      success: true,
      message: 'Delivery history created successfully',
      data: deliveryHistory
    });
  } catch (error) {
    console.error('Create delivery history error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error creating delivery history'
    });
  }
});

// @route   PUT /api/delivery-history/:id/timeline
// @desc    Add timeline event to delivery history
// @access  Private (Delivery person only)
router.put('/:id/timeline', verifyUser, async (req, res) => {
  try {
    const { status, location, notes, metadata } = req.body;

    const deliveryHistory = await DeliveryHistory.findById(req.params.id);
    
    if (!deliveryHistory) {
      return res.status(404).json({
        success: false,
        message: 'Delivery history not found'
      });
    }

    // Check if user is the delivery person
    if (deliveryHistory.deliveryPerson.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Only the assigned delivery person can update timeline'
      });
    }

    await deliveryHistory.addTimelineEvent(status, location, notes, metadata);

    res.json({
      success: true,
      message: 'Timeline event added successfully',
      data: deliveryHistory
    });
  } catch (error) {
    console.error('Add timeline event error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error adding timeline event'
    });
  }
});

// @route   PUT /api/delivery-history/:id/location
// @desc    Update delivery person location
// @access  Private (Delivery person only)
router.put('/:id/location', verifyUser, async (req, res) => {
  try {
    const { latitude, longitude, speed, heading } = req.body;

    const deliveryHistory = await DeliveryHistory.findById(req.params.id);
    
    if (!deliveryHistory) {
      return res.status(404).json({
        success: false,
        message: 'Delivery history not found'
      });
    }

    // Check if user is the delivery person
    if (deliveryHistory.deliveryPerson.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Only the assigned delivery person can update location'
      });
    }

    await deliveryHistory.updateLocation(latitude, longitude, speed, heading);

    res.json({
      success: true,
      message: 'Location updated successfully',
      data: deliveryHistory
    });
  } catch (error) {
    console.error('Update location error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating location'
    });
  }
});

// @route   PUT /api/delivery-history/:id/feedback
// @desc    Add customer feedback
// @access  Private (Customer only)
router.put('/:id/feedback', verifyUser, async (req, res) => {
  try {
    const { rating, review, categories, issues, wouldRecommend } = req.body;

    const deliveryHistory = await DeliveryHistory.findById(req.params.id);
    
    if (!deliveryHistory) {
      return res.status(404).json({
        success: false,
        message: 'Delivery history not found'
      });
    }

    // Check if user is the customer
    if (deliveryHistory.customer.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Only the customer can add feedback'
      });
    }

    await deliveryHistory.addCustomerFeedback({
      rating,
      review,
      categories,
      issues,
      wouldRecommend
    });

    res.json({
      success: true,
      message: 'Feedback added successfully',
      data: deliveryHistory
    });
  } catch (error) {
    console.error('Add feedback error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error adding feedback'
    });
  }
});

// @route   POST /api/delivery-history/:id/issues
// @desc    Add issue to delivery history
// @access  Private (User only)
router.post('/:id/issues', verifyUser, async (req, res) => {
  try {
    const { type, description } = req.body;

    const deliveryHistory = await DeliveryHistory.findById(req.params.id);
    
    if (!deliveryHistory) {
      return res.status(404).json({
        success: false,
        message: 'Delivery history not found'
      });
    }

    // Check if user is authorized (customer, delivery person, or admin)
    const isAuthorized = 
      deliveryHistory.customer.toString() === req.user._id.toString() ||
      deliveryHistory.deliveryPerson.toString() === req.user._id.toString() ||
      req.user.isAdmin;

    if (!isAuthorized) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to add issues to this delivery'
      });
    }

    await deliveryHistory.addIssue(type, description, req.user._id);

    res.json({
      success: true,
      message: 'Issue added successfully',
      data: deliveryHistory
    });
  } catch (error) {
    console.error('Add issue error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error adding issue'
    });
  }
});

// @route   PUT /api/delivery-history/:id/issues/:issueIndex/resolve
// @desc    Resolve issue in delivery history
// @access  Private (Admin only)
router.put('/:id/issues/:issueIndex/resolve', verifyUser, async (req, res) => {
  try {
    const { resolution } = req.body;
    const { issueIndex } = req.params;

    // Only admin users can resolve issues
    if (!req.user.isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Only admin users can resolve issues'
      });
    }

    const deliveryHistory = await DeliveryHistory.findById(req.params.id);
    
    if (!deliveryHistory) {
      return res.status(404).json({
        success: false,
        message: 'Delivery history not found'
      });
    }

    await deliveryHistory.resolveIssue(parseInt(issueIndex), resolution);

    res.json({
      success: true,
      message: 'Issue resolved successfully',
      data: deliveryHistory
    });
  } catch (error) {
    console.error('Resolve issue error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error resolving issue'
    });
  }
});

module.exports = router;
