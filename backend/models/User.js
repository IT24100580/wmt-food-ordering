const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    maxlength: [50, 'Name cannot exceed 50 characters']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please enter a valid email']
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters long']
  },
  phone: {
    type: String,
    match: [/^\d{10,15}$/, 'Please enter a valid phone number']
  },
  address: {
    type: String,
    maxlength: [200, 'Address cannot exceed 200 characters']
  },
  isActive: {
    type: Boolean,
    default: true
  },
  orderCount: {
    type: Number,
    default: 0
  },
  totalSpent: {
    type: Number,
    default: 0
  },
  averageOrder: {
    type: Number,
    default: 0
  },
  favoriteCuisine: {
    type: String
  },
  dietaryRestrictions: {
    type: String
  },
  notificationsEnabled: {
    type: Boolean,
    default: true
  },
  lastLogin: {
    type: Date
  },
  // Delivery person profile fields
  isDeliveryPerson: {
    type: Boolean,
    default: false
  },
  deliveryProfile: {
    vehicleType: {
      type: String,
      enum: ['motorcycle', 'bicycle', 'car', 'van', 'scooter'],
      default: 'motorcycle'
    },
    vehicleNumber: {
      type: String,
      required: function() {
        return this.isDeliveryPerson;
      }
    },
    licenseNumber: {
      type: String,
      required: function() {
        return this.isDeliveryPerson;
      }
    },
    isAvailable: {
      type: Boolean,
      default: true
    },
    currentLocation: {
      latitude: {
        type: Number,
        default: 0
      },
      longitude: {
        type: Number,
        default: 0
      },
      lastUpdated: {
        type: Date,
        default: Date.now
      }
    },
    rating: {
      type: Number,
      min: 0,
      max: 5,
      default: 5
    },
    totalDeliveries: {
      type: Number,
      default: 0
    },
    activeDeliveries: {
      type: Number,
      default: 0
    },
    maxDeliveries: {
      type: Number,
      default: 3
    },
    emergencyContact: {
      name: String,
      phone: String,
      relationship: String
    },
    earnings: {
      total: {
        type: Number,
        default: 0
      },
      thisWeek: {
        type: Number,
        default: 0
      },
      thisMonth: {
        type: Number,
        default: 0
      }
    },
    deliveryStats: {
      averageDeliveryTime: {
        type: Number,
        default: 0
      },
      onTimeDeliveryRate: {
        type: Number,
        default: 100
      },
      customerSatisfaction: {
        type: Number,
        default: 100
      }
    }
  }
}, {
  timestamps: true
});

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Update order statistics
userSchema.methods.updateOrderStats = async function(orderAmount) {
  this.orderCount += 1;
  this.totalSpent += orderAmount;
  this.averageOrder = this.totalSpent / this.orderCount;
  return this.save();
};

// Delivery person methods
userSchema.methods.canTakeMoreOrders = function() {
  if (!this.isDeliveryPerson) return false;
  return this.deliveryProfile.isAvailable && 
         this.isActive && 
         this.deliveryProfile.activeDeliveries < this.deliveryProfile.maxDeliveries;
};

userSchema.methods.updateRating = function(newRating) {
  if (!this.isDeliveryPerson) return this;
  // Simple average rating calculation
  this.deliveryProfile.rating = (this.deliveryProfile.rating + newRating) / 2;
  return this.save();
};

userSchema.methods.incrementDeliveryCount = function() {
  if (!this.isDeliveryPerson) return this;
  this.deliveryProfile.totalDeliveries += 1;
  return this.save();
};

userSchema.methods.updateEarnings = function(amount) {
  if (!this.isDeliveryPerson) return this;
  this.deliveryProfile.earnings.total += amount;
  this.deliveryProfile.earnings.thisWeek += amount;
  this.deliveryProfile.earnings.thisMonth += amount;
  return this.save();
};

userSchema.methods.updateLocation = function(latitude, longitude) {
  if (!this.isDeliveryPerson) return this;
  this.deliveryProfile.currentLocation = {
    latitude,
    longitude,
    lastUpdated: new Date()
  };
  return this.save();
};

userSchema.methods.setAvailability = function(isAvailable) {
  if (!this.isDeliveryPerson) return this;
  this.deliveryProfile.isAvailable = isAvailable;
  return this.save();
};

// Static method to find available delivery persons
userSchema.statics.findAvailableDeliveryPersons = function() {
  return this.find({
    isActive: true,
    isDeliveryPerson: true,
    'deliveryProfile.isAvailable': true,
    $expr: { $lt: ['$deliveryProfile.activeDeliveries', '$deliveryProfile.maxDeliveries'] }
  }).sort({ 'deliveryProfile.rating': -1, 'deliveryProfile.totalDeliveries': 1 });
};

module.exports = mongoose.model('User', userSchema);
