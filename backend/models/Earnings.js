const mongoose = require('mongoose');

const earningsSchema = new mongoose.Schema({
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
  amount: {
    type: Number,
    required: [true, 'Earnings amount is required'],
    min: [0, 'Earnings cannot be negative']
  },
  type: {
    type: String,
    enum: ['delivery_fee', 'tip', 'bonus', 'penalty', 'adjustment'],
    required: [true, 'Earnings type is required']
  },
  description: {
    type: String,
    maxlength: [200, 'Description cannot exceed 200 characters'],
    trim: true
  },
  date: {
    type: Date,
    required: [true, 'Earnings date is required']
  },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'paid', 'cancelled'],
    default: 'confirmed'
  },
  paymentMethod: {
    type: String,
    enum: ['cash', 'bank_transfer', 'digital_wallet', 'check'],
    default: 'bank_transfer'
  },
  paidAt: {
    type: Date
  },
  commissionRate: {
    type: Number,
    default: 0.10,
    min: [0, 'Commission rate cannot be negative'],
    max: [1, 'Commission rate cannot exceed 100%']
  },
  baseAmount: {
    type: Number,
    default: 0
  },
  adjustments: [{
    type: {
      type: String,
      enum: ['bonus', 'penalty', 'fee', 'refund']
    },
    amount: Number,
    reason: String,
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  metadata: {
    deliveryDistance: Number,
    deliveryTime: Number,
    orderValue: Number,
    customerRating: Number,
    weatherConditions: String,
    peakHour: Boolean
  }
}, {
  timestamps: true
});

// Index for efficient queries
earningsSchema.index({ deliveryPerson: 1, date: -1 });
earningsSchema.index({ deliveryPerson: 1, status: 1 });
earningsSchema.index({ date: -1 });
earningsSchema.index({ order: 1 });

// Pre-save middleware to calculate total amount
earningsSchema.pre('save', function(next) {
  if (this.isModified('baseAmount') || this.isModified('commissionRate')) {
    this.amount = this.baseAmount * this.commissionRate;
    
    // Add adjustments to total amount
    this.adjustments.forEach(adjustment => {
      if (adjustment.type === 'bonus' || adjustment.type === 'refund') {
        this.amount += adjustment.amount;
      } else if (adjustment.type === 'penalty' || adjustment.type === 'fee') {
        this.amount -= adjustment.amount;
      }
    });
  }
  next();
});

// Static method to get earnings summary for a delivery person
earningsSchema.statics.getEarningsSummary = async function(deliveryPersonId, startDate, endDate) {
  const matchConditions = {
    deliveryPerson: deliveryPersonId,
    date: {
      $gte: new Date(startDate),
      $lte: new Date(endDate)
    }
  };

  const summary = await this.aggregate([
    { $match: matchConditions },
    {
      $group: {
        _id: null,
        totalEarnings: { $sum: '$amount' },
        deliveryFeeEarnings: {
          $sum: { $cond: [{ $eq: ['$type', 'delivery_fee'] }, '$amount', 0] }
        },
        tipEarnings: {
          $sum: { $cond: [{ $eq: ['$type', 'tip'] }, '$amount', 0] }
        },
        bonusEarnings: {
          $sum: { $cond: [{ $eq: ['$type', 'bonus'] }, '$amount', 0] }
        },
        penaltyAmount: {
          $sum: { $cond: [{ $eq: ['$type', 'penalty'] }, '$amount', 0] }
        },
        totalDeliveries: { $sum: 1 },
        averageEarningsPerDelivery: { $avg: '$amount' },
        paidEarnings: {
          $sum: { $cond: [{ $eq: ['$status', 'paid'] }, '$amount', 0] }
        },
        pendingEarnings: {
          $sum: { $cond: [{ $eq: ['$status', 'pending'] }, '$amount', 0] }
        }
      }
    }
  ]);

  return summary[0] || {
    totalEarnings: 0,
    deliveryFeeEarnings: 0,
    tipEarnings: 0,
    bonusEarnings: 0,
    penaltyAmount: 0,
    totalDeliveries: 0,
    averageEarningsPerDelivery: 0,
    paidEarnings: 0,
    pendingEarnings: 0
  };
};

// Static method to get daily earnings for a delivery person
earningsSchema.statics.getDailyEarnings = async function(deliveryPersonId, startDate, endDate) {
  const dailyEarnings = await this.aggregate([
    {
      $match: {
        deliveryPerson: deliveryPersonId,
        date: {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        }
      }
    },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$date' } },
        totalEarnings: { $sum: '$amount' },
        deliveryCount: { $sum: 1 },
        tips: { $sum: { $cond: [{ $eq: ['$type', 'tip'] }, '$amount', 0] } },
        fees: { $sum: { $cond: [{ $eq: ['$type', 'delivery_fee'] }, '$amount', 0] } }
      }
    },
    { $sort: { _id: 1 } }
  ]);

  return dailyEarnings;
};

// Static method to get weekly earnings trend
earningsSchema.statics.getWeeklyEarnings = async function(deliveryPersonId, weeks = 8) {
  const weeklyEarnings = await this.aggregate([
    {
      $match: {
        deliveryPerson: deliveryPersonId,
        date: {
          $gte: new Date(Date.now() - weeks * 7 * 24 * 60 * 60 * 1000)
        }
      }
    },
    {
      $group: {
        _id: {
          year: { $year: '$date' },
          week: { $week: '$date' }
        },
        totalEarnings: { $sum: '$amount' },
        deliveryCount: { $sum: 1 }
      }
    },
    { $sort: { '_id.year': 1, '_id.week': 1 } }
  ]);

  return weeklyEarnings;
};

// Static method to get earnings by type
earningsSchema.statics.getEarningsByType = async function(deliveryPersonId, startDate, endDate) {
  const earningsByType = await this.aggregate([
    {
      $match: {
        deliveryPerson: deliveryPersonId,
        date: {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        }
      }
    },
    {
      $group: {
        _id: '$type',
        totalAmount: { $sum: '$amount' },
        count: { $sum: 1 },
        average: { $avg: '$amount' }
      }
    }
  ]);

  return earningsByType;
};

// Static method to get payment status summary
earningsSchema.statics.getPaymentStatusSummary = async function(deliveryPersonId) {
  const statusSummary = await this.aggregate([
    { $match: { deliveryPerson: deliveryPersonId } },
    {
      $group: {
        _id: '$status',
        totalAmount: { $sum: '$amount' },
        count: { $sum: 1 }
      }
    }
  ]);

  return statusSummary;
};

// Instance method to mark as paid
earningsSchema.methods.markAsPaid = function(paymentMethod = 'bank_transfer') {
  this.status = 'paid';
  this.paidAt = new Date();
  this.paymentMethod = paymentMethod;
  return this.save();
};

// Instance method to add adjustment
earningsSchema.methods.addAdjustment = function(type, amount, reason) {
  this.adjustments.push({
    type,
    amount,
    reason,
    createdAt: new Date()
  });
  return this.save();
};

module.exports = mongoose.model('Earnings', earningsSchema);
