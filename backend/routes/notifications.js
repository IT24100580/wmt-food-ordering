const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const Notification = require('../models/Notification');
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

// @route   GET /api/notifications
// @desc    Get user notifications
// @access  Private (User only)
router.get('/', verifyUser, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      type,
      status,
      unreadOnly = false,
      priority
    } = req.query;

    const result = await Notification.getUserNotifications(req.user._id, {
      page: parseInt(page),
      limit: parseInt(limit),
      type,
      status,
      unreadOnly: unreadOnly === 'true',
      priority
    });

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Get notifications error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching notifications'
    });
  }
});

// @route   GET /api/notifications/unread-count
// @desc    Get unread notifications count
// @access  Private (User only)
router.get('/unread-count', verifyUser, async (req, res) => {
  try {
    const unreadCount = await Notification.countDocuments({
      recipient: req.user._id,
      readAt: { $exists: false },
      $or: [
        { expiresAt: { $exists: false } },
        { expiresAt: { $gt: new Date() } }
      ]
    });

    res.json({
      success: true,
      data: { unreadCount }
    });
  } catch (error) {
    console.error('Get unread count error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching unread count'
    });
  }
});

// @route   PUT /api/notifications/mark-read
// @desc    Mark notifications as read
// @access  Private (User only)
router.put('/mark-read', verifyUser, [
  body('notificationIds').optional().isArray().withMessage('Notification IDs must be an array')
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

    const { notificationIds } = req.body;
    
    const markedCount = await Notification.markAsRead(req.user._id, notificationIds);

    res.json({
      success: true,
      message: `${markedCount} notifications marked as read`,
      data: { markedCount }
    });
  } catch (error) {
    console.error('Mark notifications as read error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error marking notifications as read'
    });
  }
});

// @route   PUT /api/notifications/:id/mark-read
// @desc    Mark specific notification as read
// @access  Private (User only)
router.put('/:id/mark-read', verifyUser, async (req, res) => {
  try {
    const notification = await Notification.findById(req.params.id);
    
    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found'
      });
    }

    if (notification.recipient.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You can only mark your own notifications as read'
      });
    }

    await notification.markAsRead();

    res.json({
      success: true,
      message: 'Notification marked as read',
      data: notification
    });
  } catch (error) {
    console.error('Mark notification as read error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error marking notification as read'
    });
  }
});

// @route   DELETE /api/notifications/:id
// @desc    Delete notification
// @access  Private (User only)
router.delete('/:id', verifyUser, async (req, res) => {
  try {
    const notification = await Notification.findById(req.params.id);
    
    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found'
      });
    }

    if (notification.recipient.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You can only delete your own notifications'
      });
    }

    await Notification.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Notification deleted successfully'
    });
  } catch (error) {
    console.error('Delete notification error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error deleting notification'
    });
  }
});

// @route   POST /api/notifications
// @desc    Create notification (Admin only)
// @access  Private (Admin only)
router.post('/', verifyUser, [
  body('recipientId').isMongoId().withMessage('Valid recipient ID is required'),
  body('type').isIn([
    'new_order', 'order_assigned', 'order_pickup', 'order_delivered', 'order_cancelled',
    'payment_received', 'delivery_review', 'availability_update', 'earnings_paid',
    'system_alert', 'customer_message', 'delivery_update', 'rating_received'
  ]).withMessage('Valid notification type is required'),
  body('title').trim().isLength({ min: 1, max: 100 }).withMessage('Title is required and must be between 1 and 100 characters'),
  body('message').trim().isLength({ min: 1, max: 500 }).withMessage('Message is required and must be between 1 and 500 characters')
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

    // Only admin users can create notifications
    if (!req.user.isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Only admin users can create notifications'
      });
    }

    const { recipientId, type, title, message, data, priority, channels, actionRequired } = req.body;

    const notification = await Notification.createNotification({
      recipient: recipientId,
      sender: req.user._id,
      type,
      title,
      message,
      data: data || {},
      priority: priority || 'normal',
      channels: channels || ['in_app'],
      actionRequired: actionRequired || false
    });

    res.status(201).json({
      success: true,
      message: 'Notification created successfully',
      data: notification
    });
  } catch (error) {
    console.error('Create notification error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error creating notification'
    });
  }
});

// @route   POST /api/notifications/broadcast
// @desc    Broadcast notification to multiple users (Admin only)
// @access  Private (Admin only)
router.post('/broadcast', verifyUser, [
  body('recipientIds').isArray({ min: 1 }).withMessage('Recipient IDs array is required'),
  body('type').isIn([
    'new_order', 'order_assigned', 'order_pickup', 'order_delivered', 'order_cancelled',
    'payment_received', 'delivery_review', 'availability_update', 'earnings_paid',
    'system_alert', 'customer_message', 'delivery_update', 'rating_received'
  ]).withMessage('Valid notification type is required'),
  body('title').trim().isLength({ min: 1, max: 100 }).withMessage('Title is required and must be between 1 and 100 characters'),
  body('message').trim().isLength({ min: 1, max: 500 }).withMessage('Message is required and must be between 1 and 500 characters')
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

    // Only admin users can broadcast notifications
    if (!req.user.isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Only admin users can broadcast notifications'
      });
    }

    const { recipientIds, type, title, message, data, priority, channels } = req.body;

    const notifications = await Promise.all(
      recipientIds.map(recipientId => 
        Notification.createNotification({
          recipient: recipientId,
          sender: req.user._id,
          type,
          title,
          message,
          data: data || {},
          priority: priority || 'normal',
          channels: channels || ['in_app']
        })
      )
    );

    res.status(201).json({
      success: true,
      message: `Notifications sent to ${recipientIds.length} users`,
      data: notifications
    });
  } catch (error) {
    console.error('Broadcast notification error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error broadcasting notifications'
    });
  }
});

// @route   POST /api/notifications/order/:orderId
// @desc    Create order-related notification (System only)
// @access  Private (System/Admin only)
router.post('/order/:orderId', verifyUser, [
  body('type').isIn(['new_order', 'order_assigned', 'order_pickup', 'order_delivered', 'order_cancelled']).withMessage('Valid order notification type is required')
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

    // Only admin users can create order notifications
    if (!req.user.isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Only admin users can create order notifications'
      });
    }

    const Order = require('../models/Order');
    const order = await Order.findById(req.params.orderId).populate('user restaurant deliveryPerson');
    
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    const notifications = await Notification.createOrderNotification(order, req.body.type);

    res.status(201).json({
      success: true,
      message: 'Order notifications created successfully',
      data: notifications
    });
  } catch (error) {
    console.error('Create order notification error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error creating order notification'
    });
  }
});

// @route   DELETE /api/notifications/cleanup
// @desc    Cleanup expired notifications (System only)
// @access  Private (Admin only)
router.delete('/cleanup', verifyUser, async (req, res) => {
  try {
    // Only admin users can cleanup notifications
    if (!req.user.isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Only admin users can cleanup notifications'
      });
    }

    const deletedCount = await Notification.cleanupExpiredNotifications();

    res.json({
      success: true,
      message: `${deletedCount} expired notifications cleaned up`,
      data: { deletedCount }
    });
  } catch (error) {
    console.error('Cleanup notifications error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error cleaning up notifications'
    });
  }
});

module.exports = router;
