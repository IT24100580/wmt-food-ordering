const mongoose = require('mongoose');

const deliveryReviewSchema = new mongoose.Schema({
  order: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Order',
    required: [true, 'Order is required']
  },
  deliveryPerson: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'DeliveryPerson',
    required: [true, 'Delivery person is required']
  },
  customer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Customer is required']
  },
  rating: {
    type: Number,
    required: [true, 'Rating is required'],
    min: [1, 'Rating must be at least 1'],
    max: [5, 'Rating cannot exceed 5']
  },
  review: {
    type: String,
    maxlength: [500, 'Review cannot exceed 500 characters'],
    trim: true
  },
  categories: {
    punctuality: {
      type: Number,
      min: 1,
      max: 5,
      default: 5
    },
    professionalism: {
      type: Number,
      min: 1,
      max: 5,
      default: 5
    },
    communication: {
      type: Number,
      min: 1,
      max: 5,
      default: 5
    },
    safety: {
      type: Number,
      min: 1,
      max: 5,
      default: 5
    }
  },
  deliveryTime: {
    actual: {
      type: Number,
      required: true
    },
    estimated: {
      type: Number,
      required: true
    }
  },
  issues: [{
    type: String,
    enum: ['late', 'rude', 'damaged_package', 'wrong_items', 'no_contact', 'other']
  }],
  wouldRecommend: {
    type: Boolean,
    default: true
  },
  isVerified: {
    type: Boolean,
    default: false
  },
  response: {
    text: String,
    respondedAt: Date,
    respondedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  }
}, {
  timestamps: true
});

// Index for efficient queries
deliveryReviewSchema.index({ deliveryPerson: 1, createdAt: -1 });
deliveryReviewSchema.index({ customer: 1, createdAt: -1 });
deliveryReviewSchema.index({ order: 1 });
deliveryReviewSchema.index({ rating: -1 });

// Pre-save middleware to calculate average rating
deliveryReviewSchema.pre('save', function(next) {
  if (this.isModified('rating')) {
    // Update delivery person's average rating
    this.constructor.model('DeliveryPerson').findByIdAndUpdate(
      this.deliveryPerson,
      {
        $inc: { totalDeliveries: 1 },
        $set: {
          lastDeliveryTime: new Date()
        }
      }
    ).exec();
    
    // Calculate new average rating
    this.constructor.find({ deliveryPerson: this.deliveryPerson })
      .then(reviews => {
        const totalRating = reviews.reduce((sum, review) => sum + review.rating, 0);
        const averageRating = totalRating / reviews.length;
        
        return this.constructor.model('DeliveryPerson').findByIdAndUpdate(
          this.deliveryPerson,
          { rating: averageRating }
        );
      })
      .catch(err => console.error('Error updating rating:', err));
  }
  next();
});

// Static method to get delivery person stats
deliveryReviewSchema.statics.getDeliveryPersonStats = async function(deliveryPersonId) {
  const stats = await this.aggregate([
    { $match: { deliveryPerson: mongoose.Types.ObjectId(deliveryPersonId) } },
    {
      $group: {
        _id: null,
        averageRating: { $avg: '$rating' },
        totalReviews: { $sum: 1 },
        ratingDistribution: {
          $push: '$rating'
        },
        categoryAverages: {
          avgPunctuality: { $avg: '$categories.punctuality' },
          avgProfessionalism: { $avg: '$categories.professionalism' },
          avgCommunication: { $avg: '$categories.communication' },
          avgSafety: { $avg: '$categories.safety' }
        },
        recommendationRate: {
          $avg: { $cond: ['$wouldRecommend', 1, 0] }
        }
      }
    }
  ]);

  return stats[0] || {
    averageRating: 5,
    totalReviews: 0,
    ratingDistribution: [],
    categoryAverages: {
      avgPunctuality: 5,
      avgProfessionalism: 5,
      avgCommunication: 5,
      avgSafety: 5
    },
    recommendationRate: 100
  };
};

// Static method to get customer delivery reviews
deliveryReviewSchema.statics.getCustomerReviews = async function(customerId, page = 1, limit = 10) {
  const reviews = await this.find({ customer: customerId })
    .populate('deliveryPerson', 'name email')
    .populate('order', 'totalPrice createdAt')
    .sort({ createdAt: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit);

  const total = await this.countDocuments({ customer: customerId });

  return {
    reviews,
    pagination: {
      current: page,
      pages: Math.ceil(total / limit),
      total
    }
  };
};

module.exports = mongoose.model('DeliveryReview', deliveryReviewSchema);
