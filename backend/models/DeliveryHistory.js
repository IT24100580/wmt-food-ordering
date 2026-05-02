const mongoose = require('mongoose');

const deliveryHistorySchema = new mongoose.Schema({
  deliveryPerson: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Delivery person is required']
  },
  order: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Order',
    required: [true, 'Order is required']
  },
  customer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Customer is required']
  },
  restaurant: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Restaurant',
    required: [true, 'Restaurant is required']
  },
  status: {
    type: String,
    enum: ['assigned', 'picked_up', 'in_transit', 'delivered', 'cancelled'],
    required: [true, 'Status is required']
  },
  timeline: [{
    status: {
      type: String,
      enum: ['assigned', 'picked_up', 'in_transit', 'delivered', 'cancelled'],
      required: true
    },
    timestamp: {
      type: Date,
      default: Date.now
    },
    location: {
      latitude: Number,
      longitude: Number,
      address: String
    },
    notes: String,
    metadata: mongoose.Schema.Types.Mixed
  }],
  pickupDetails: {
    pickupTime: Date,
    pickupLocation: {
      latitude: Number,
      longitude: Number,
      address: String
    },
    pickupInstructions: String,
    actualPickupTime: Date,
    restaurantContact: String
  },
  deliveryDetails: {
    deliveryTime: Date,
    deliveryLocation: {
      latitude: Number,
      longitude: Number,
      address: String
    },
    deliveryInstructions: String,
    actualDeliveryTime: Date,
    customerContact: String
  },
  performance: {
    pickupDelay: Number, // in minutes
    deliveryDelay: Number, // in minutes
    totalDeliveryTime: Number, // in minutes
    distanceTraveled: Number, // in km
    routeEfficiency: Number, // percentage
    fuelConsumption: Number, // in liters
    weatherConditions: String,
    trafficConditions: String
  },
  earnings: {
    baseAmount: Number,
    tipAmount: Number,
    bonusAmount: Number,
    penaltyAmount: Number,
    totalAmount: Number,
    commissionRate: Number,
    paymentStatus: {
      type: String,
      enum: ['pending', 'confirmed', 'paid', 'cancelled'],
      default: 'pending'
    }
  },
  customerFeedback: {
    rating: {
      type: Number,
      min: 1,
      max: 5
    },
    review: String,
    categories: {
      punctuality: Number,
      professionalism: Number,
      communication: Number,
      safety: Number
    },
    issues: [String],
    wouldRecommend: Boolean,
    feedbackDate: Date
  },
  issues: [{
    type: {
      type: String,
      enum: ['late_pickup', 'late_delivery', 'wrong_address', 'damaged_items', 'rude_behavior', 'no_contact', 'other']
    },
    description: String,
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    reportedAt: {
      type: Date,
      default: Date.now
    },
    resolved: {
      type: Boolean,
      default: false
    },
    resolution: String
  }],
  route: [{
    timestamp: Date,
    latitude: Number,
    longitude: Number,
    speed: Number,
    heading: Number
  }],
  metadata: {
    orderValue: Number,
    itemsCount: Number,
    packageSize: String,
    specialHandling: Boolean,
    peakHour: Boolean,
    weekend: Boolean,
    holiday: Boolean
  }
}, {
  timestamps: true
});

// Index for efficient queries
deliveryHistorySchema.index({ deliveryPerson: 1, createdAt: -1 });
deliveryHistorySchema.index({ deliveryPerson: 1, status: 1 });
deliveryHistorySchema.index({ customer: 1, createdAt: -1 });
deliveryHistorySchema.index({ order: 1 });
deliveryHistorySchema.index({ restaurant: 1 });
deliveryHistorySchema.index({ 'timeline.timestamp': -1 });

// Pre-save middleware to calculate performance metrics
deliveryHistorySchema.pre('save', function(next) {
  if (this.isModified('timeline') && this.timeline.length >= 2) {
    // Calculate total delivery time
    const assignedTime = this.timeline.find(t => t.status === 'assigned')?.timestamp;
    const deliveredTime = this.timeline.find(t => t.status === 'delivered')?.timestamp;
    
    if (assignedTime && deliveredTime) {
      this.performance.totalDeliveryTime = Math.floor(
        (deliveredTime - assignedTime) / (1000 * 60) // convert to minutes
      );
    }
    
    // Calculate pickup delay
    const pickupTime = this.timeline.find(t => t.status === 'picked_up')?.timestamp;
    if (pickupTime && this.pickupDetails.pickupTime) {
      this.performance.pickupDelay = Math.floor(
        (pickupTime - this.pickupDetails.pickupTime) / (1000 * 60)
      );
    }
    
    // Calculate delivery delay
    const deliveryTime = this.timeline.find(t => t.status === 'delivered')?.timestamp;
    if (deliveryTime && this.deliveryDetails.deliveryTime) {
      this.performance.deliveryDelay = Math.floor(
        (deliveryTime - this.deliveryDetails.deliveryTime) / (1000 * 60)
      );
    }
  }
  next();
});

// Static method to get delivery history for a delivery person
deliveryHistorySchema.statics.getDeliveryPersonHistory = async function(deliveryPersonId, options = {}) {
  const {
    page = 1,
    limit = 20,
    startDate,
    endDate,
    status,
    sortBy = 'createdAt',
    sortOrder = 'desc'
  } = options;
  
  let query = { deliveryPerson: deliveryPersonId };
  
  if (startDate && endDate) {
    query.createdAt = {
      $gte: new Date(startDate),
      $lte: new Date(endDate)
    };
  }
  
  if (status) query.status = status;
  
  const sort = {};
  sort[sortBy] = sortOrder === 'desc' ? -1 : 1;
  
  const deliveries = await this.find(query)
    .populate('customer', 'name email phone')
    .populate('restaurant', 'name cuisine address')
    .populate('order', 'totalPrice orderType')
    .sort(sort)
    .limit(limit * 1)
    .skip((page - 1) * limit);

  const total = await this.countDocuments(query);
  
  // Calculate statistics
  const stats = await this.aggregate([
    { $match: { deliveryPerson: deliveryPersonId } },
    {
      $group: {
        _id: null,
        totalDeliveries: { $sum: 1 },
        completedDeliveries: {
          $sum: { $cond: [{ $eq: ['$status', 'delivered'] }, 1, 0] }
        },
        cancelledDeliveries: {
          $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] }
        },
        averageDeliveryTime: { $avg: '$performance.totalDeliveryTime' },
        totalEarnings: { $sum: '$earnings.totalAmount' },
        averageRating: { $avg: '$customerFeedback.rating' },
        totalDistance: { $sum: '$performance.distanceTraveled' }
      }
    }
  ]);

  return {
    deliveries,
    pagination: {
      current: page,
      pages: Math.ceil(total / limit),
      total
    },
    stats: stats[0] || {
      totalDeliveries: 0,
      completedDeliveries: 0,
      cancelledDeliveries: 0,
      averageDeliveryTime: 0,
      totalEarnings: 0,
      averageRating: 0,
      totalDistance: 0
    }
  };
};

// Static method to get delivery history for a customer
deliveryHistorySchema.statics.getCustomerDeliveryHistory = async function(customerId, options = {}) {
  const {
    page = 1,
    limit = 20,
    startDate,
    endDate,
    status,
    sortBy = 'createdAt',
    sortOrder = 'desc'
  } = options;
  
  let query = { customer: customerId };
  
  if (startDate && endDate) {
    query.createdAt = {
      $gte: new Date(startDate),
      $lte: new Date(endDate)
    };
  }
  
  if (status) query.status = status;
  
  const sort = {};
  sort[sortBy] = sortOrder === 'desc' ? -1 : 1;
  
  const deliveries = await this.find(query)
    .populate('deliveryPerson', 'name phone deliveryProfile')
    .populate('restaurant', 'name cuisine address')
    .populate('order', 'totalPrice orderType')
    .sort(sort)
    .limit(limit * 1)
    .skip((page - 1) * limit);

  const total = await this.countDocuments(query);
  
  return {
    deliveries,
    pagination: {
      current: page,
      pages: Math.ceil(total / limit),
      total
    }
  };
};

// Static method to get delivery performance metrics
deliveryHistorySchema.statics.getPerformanceMetrics = async function(deliveryPersonId, period) {
  period = period || 'month';
  let dateRange;
  const now = new Date();
  
  switch (period) {
    case 'week':
      dateRange = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      break;
    case 'month':
      dateRange = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    case 'quarter':
      dateRange = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);
      break;
    case 'year':
      dateRange = new Date(now.getFullYear(), 0, 1);
      break;
    default:
      dateRange = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  }
  
  const metrics = await this.aggregate([
    {
      $match: {
        deliveryPerson: deliveryPersonId,
        createdAt: { $gte: dateRange }
      }
    },
    {
      $group: {
        _id: null,
        totalDeliveries: { $sum: 1 },
        completedDeliveries: {
          $sum: { $cond: [{ $eq: ['$status', 'delivered'] }, 1, 0] }
        },
        cancelledDeliveries: {
          $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] }
        },
        averageDeliveryTime: { $avg: '$performance.totalDeliveryTime' },
        averagePickupDelay: { $avg: '$performance.pickupDelay' },
        averageDeliveryDelay: { $avg: '$performance.deliveryDelay' },
        totalDistance: { $sum: '$performance.distanceTraveled' },
        averageDistance: { $avg: '$performance.distanceTraveled' },
        totalEarnings: { $sum: '$earnings.totalAmount' },
        averageEarningsPerDelivery: { $avg: '$earnings.totalAmount' },
        averageRating: { $avg: '$customerFeedback.rating' },
        ratingDistribution: {
          $push: '$customerFeedback.rating'
        },
        onTimeDeliveryRate: {
          $avg: {
            $cond: [
              { $lte: ['$performance.deliveryDelay', 15] },
              1,
              0
            ]
          }
        }
      }
    }
  ]);
  
  return metrics[0] || {
    totalDeliveries: 0,
    completedDeliveries: 0,
    cancelledDeliveries: 0,
    averageDeliveryTime: 0,
    averagePickupDelay: 0,
    averageDeliveryDelay: 0,
    totalDistance: 0,
    averageDistance: 0,
    totalEarnings: 0,
    averageEarningsPerDelivery: 0,
    averageRating: 0,
    ratingDistribution: [],
    onTimeDeliveryRate: 0
  };
};

// Instance method to add timeline event
deliveryHistorySchema.methods.addTimelineEvent = function(status, location = null, notes = null, metadata = null) {
  this.timeline.push({
    status,
    timestamp: new Date(),
    location,
    notes,
    metadata
  });
  
  // Update current status
  this.status = status;
  
  return this.save();
};

// Instance method to update location
deliveryHistorySchema.methods.updateLocation = function(latitude, longitude, speed = null, heading = null) {
  this.route.push({
    timestamp: new Date(),
    latitude,
    longitude,
    speed,
    heading
  });
  
  return this.save();
};

// Instance method to add customer feedback
deliveryHistorySchema.methods.addCustomerFeedback = function(feedback) {
  this.customerFeedback = {
    ...feedback,
    feedbackDate: new Date()
  };
  
  return this.save();
};

// Instance method to add issue
deliveryHistorySchema.methods.addIssue = function(type, description, reportedBy) {
  this.issues.push({
    type,
    description,
    reportedBy,
    reportedAt: new Date(),
    resolved: false
  });
  
  return this.save();
};

// Instance method to resolve issue
deliveryHistorySchema.methods.resolveIssue = function(issueIndex, resolution) {
  if (this.issues[issueIndex]) {
    this.issues[issueIndex].resolved = true;
    this.issues[issueIndex].resolution = resolution;
    return this.save();
  }
  
  return Promise.reject(new Error('Issue not found'));
};

module.exports = mongoose.model('DeliveryHistory', deliveryHistorySchema);
