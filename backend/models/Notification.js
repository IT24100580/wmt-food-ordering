const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Recipient is required']
  },
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  type: {
    type: String,
    enum: [
      'new_order',
      'order_assigned',
      'order_pickup',
      'order_delivered',
      'order_cancelled',
      'payment_received',
      'delivery_review',
      'availability_update',
      'earnings_paid',
      'system_alert',
      'customer_message',
      'delivery_update',
      'rating_received'
    ],
    required: [true, 'Notification type is required']
  },
  title: {
    type: String,
    required: [true, 'Title is required'],
    maxlength: [100, 'Title cannot exceed 100 characters'],
    trim: true
  },
  message: {
    type: String,
    required: [true, 'Message is required'],
    maxlength: [500, 'Message cannot exceed 500 characters'],
    trim: true
  },
  data: {
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order'
    },
    deliveryPersonId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    restaurantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Restaurant'
    },
    earningsId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Earnings'
    },
    reviewId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DeliveryReview'
    },
    amount: Number,
    rating: Number,
    location: {
      latitude: Number,
      longitude: Number,
      address: String
    },
    estimatedTime: Date,
    metadata: mongoose.Schema.Types.Mixed
  },
  priority: {
    type: String,
    enum: ['low', 'normal', 'high', 'urgent'],
    default: 'normal'
  },
  channels: [{
    type: String,
    enum: ['in_app', 'push', 'email', 'sms'],
    default: 'in_app'
  }],
  status: {
    type: String,
    enum: ['pending', 'sent', 'delivered', 'read', 'failed'],
    default: 'pending'
  },
  readAt: {
    type: Date
  },
  sentAt: {
    type: Date
  },
  expiresAt: {
    type: Date
  },
  actionRequired: {
    type: Boolean,
    default: false
  },
  actionUrl: {
    type: String
  },
  actionText: {
    type: String,
    maxlength: [50, 'Action text cannot exceed 50 characters']
  },
  isSilent: {
    type: Boolean,
    default: false
  },
  retryCount: {
    type: Number,
    default: 0
  },
  maxRetries: {
    type: Number,
    default: 3
  },
  deliveryAttempts: [{
    channel: String,
    attemptedAt: Date,
    status: String,
    error: String,
    response: mongoose.Schema.Types.Mixed
  }],
  tags: [String]
}, {
  timestamps: true
});

// Index for efficient queries
notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, status: 1 });
notificationSchema.index({ type: 1 });
notificationSchema.index({ priority: 1 });
notificationSchema.index({ expiresAt: 1 });

// Pre-save middleware to set expiration for certain notification types
notificationSchema.pre('save', function(next) {
  if (!this.expiresAt) {
    // Set expiration for time-sensitive notifications
    const timeSensitiveTypes = ['new_order', 'order_assigned', 'order_pickup', 'delivery_update'];
    if (timeSensitiveTypes.includes(this.type)) {
      this.expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
    }
  }
  next();
});

// Static method to create notification
notificationSchema.statics.createNotification = async function(notificationData) {
  const notification = new this(notificationData);
  await notification.save();
  
  // Trigger sending process
  await notification.send();
  
  return notification;
};

// Static method to get notifications for a user
notificationSchema.statics.getUserNotifications = async function(userId, options = {}) {
  const {
    page = 1,
    limit = 20,
    type,
    status,
    unreadOnly = false,
    priority
  } = options;
  
  let query = { recipient: userId };
  
  if (type) query.type = type;
  if (status) query.status = status;
  if (unreadOnly) query.readAt = { $exists: false };
  if (priority) query.priority = priority;
  
  // Don't include expired notifications
  query.$or = [
    { expiresAt: { $exists: false } },
    { expiresAt: { $gt: new Date() } }
  ];
  
  const notifications = await this.find(query)
    .populate('sender', 'name')
    .populate('data.orderId', 'totalPrice status')
    .populate('data.deliveryPersonId', 'name')
    .limit(limit * 1)
    .skip((page - 1) * limit)
    .sort({ createdAt: -1 });

  const total = await this.countDocuments(query);
  const unreadCount = await this.countDocuments({ 
    recipient: userId, 
    readAt: { $exists: false } 
  });

  return {
    notifications,
    pagination: {
      current: page,
      pages: Math.ceil(total / limit),
      total
    },
    unreadCount
  };
};

// Static method to mark notifications as read
notificationSchema.statics.markAsRead = async function(userId, notificationIds = null) {
  let query = { recipient: userId, readAt: { $exists: false } };
  
  if (notificationIds) {
    query._id = { $in: Array.isArray(notificationIds) ? notificationIds : [notificationIds] };
  }
  
  const result = await this.updateMany(
    query,
    { 
      readAt: new Date(),
      status: 'read'
    }
  );
  
  return result.modifiedCount;
};

// Static method to create order-related notifications
notificationSchema.statics.createOrderNotification = async function(order, type, additionalData = {}) {
  const notifications = [];
  
  switch (type) {
    case 'new_order':
      // Notify restaurant
      notifications.push({
        recipient: order.restaurant.owner,
        type: 'new_order',
        title: 'New Order Received',
        message: `New order #${order._id.toString().slice(-6)} for $${order.totalPrice.toFixed(2)}`,
        data: {
          orderId: order._id,
          restaurantId: order.restaurant,
          customerId: order.user,
          amount: order.totalPrice
        },
        priority: 'high',
        actionRequired: true,
        actionUrl: `/admin/orders/${order._id}`,
        actionText: 'View Order'
      });
      break;
      
    case 'order_assigned':
      // Notify delivery person
      notifications.push({
        recipient: order.deliveryPerson,
        type: 'order_assigned',
        title: 'New Delivery Assigned',
        message: `Delivery assigned for order #${order._id.toString().slice(-6)}`,
        data: {
          orderId: order._id,
          customerId: order.user,
          restaurantId: order.restaurant,
          estimatedTime: order.estimatedDeliveryTime
        },
        priority: 'high',
        actionRequired: true,
        actionUrl: `/delivery/orders/${order._id}`,
        actionText: 'View Details'
      });
      
      // Notify customer
      notifications.push({
        recipient: order.user,
        type: 'delivery_update',
        title: 'Delivery Person Assigned',
        message: `Your order #${order._id.toString().slice(-6)} has been assigned to a delivery person`,
        data: {
          orderId: order._id,
          deliveryPersonId: order.deliveryPerson,
          estimatedTime: order.estimatedDeliveryTime
        },
        priority: 'normal'
      });
      break;
      
    case 'order_delivered':
      // Notify customer
      notifications.push({
        recipient: order.user,
        type: 'order_delivered',
        title: 'Order Delivered',
        message: `Your order #${order._id.toString().slice(-6)} has been delivered`,
        data: {
          orderId: order._id,
          deliveryPersonId: order.deliveryPerson
        },
        priority: 'normal',
        actionUrl: `/orders/${order._id}/review`,
        actionText: 'Rate Delivery'
      });
      break;
  }
  
  const createdNotifications = await Promise.all(
    notifications.map(notification => this.createNotification(notification))
  );
  
  return createdNotifications;
};

// Instance method to send notification
notificationSchema.methods.send = async function() {
  try {
    this.status = 'sent';
    this.sentAt = new Date();
    
    // Send through configured channels
    for (const channel of this.channels) {
      await this.sendViaChannel(channel);
    }
    
    this.status = 'delivered';
    await this.save();
    
    return true;
  } catch (error) {
    console.error('Send notification error:', error);
    this.status = 'failed';
    await this.save();
    return false;
  }
};

// Instance method to send via specific channel
notificationSchema.methods.sendViaChannel = async function(channel) {
  const attempt = {
    channel,
    attemptedAt: new Date(),
    status: 'pending'
  };
  
  try {
    switch (channel) {
      case 'push':
        // Implement push notification logic
        await this.sendPushNotification();
        break;
      case 'email':
        // Implement email notification logic
        await this.sendEmailNotification();
        break;
      case 'sms':
        // Implement SMS notification logic
        await this.sendSMSNotification();
        break;
      case 'in_app':
        // In-app notifications are stored in database
        attempt.status = 'delivered';
        break;
    }
  } catch (error) {
    attempt.status = 'failed';
    attempt.error = error.message;
    throw error;
  } finally {
    this.deliveryAttempts.push(attempt);
  }
};

// Instance method to send push notification
notificationSchema.methods.sendPushNotification = async function() {
  // Implement push notification logic using a service like Firebase Cloud Messaging
  // This is a placeholder implementation
  console.log(`Push notification sent to ${this.recipient}: ${this.title}`);
};

// Instance method to send email notification
notificationSchema.methods.sendEmailNotification = async function() {
  // Implement email notification logic using a service like SendGrid or Nodemailer
  // This is a placeholder implementation
  console.log(`Email notification sent to ${this.recipient}: ${this.title}`);
};

// Instance method to send SMS notification
notificationSchema.methods.sendSMSNotification = async function() {
  // Implement SMS notification logic using a service like Twilio
  // This is a placeholder implementation
  console.log(`SMS notification sent to ${this.recipient}: ${this.title}`);
};

// Instance method to mark as read
notificationSchema.methods.markAsRead = async function() {
  this.readAt = new Date();
  this.status = 'read';
  return this.save();
};

// Static method to cleanup expired notifications
notificationSchema.statics.cleanupExpiredNotifications = async function() {
  const result = await this.deleteMany({
    expiresAt: { $lt: new Date() }
  });
  
  return result.deletedCount;
};

module.exports = mongoose.model('Notification', notificationSchema);
