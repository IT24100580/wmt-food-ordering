const mongoose = require('mongoose');

const deliveryPersonSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Delivery person name is required'],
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
  phone: {
    type: String,
    required: [true, 'Phone number is required'],
    match: [/^[0-9]{10}$/, 'Please enter a valid 10-digit phone number']
  },
  vehicleType: {
    type: String,
    required: [true, 'Vehicle type is required'],
    enum: ['motorcycle', 'bicycle', 'car', 'van', 'scooter'],
    default: 'motorcycle'
  },
  vehicleNumber: {
    type: String,
    required: [true, 'Vehicle number is required'],
    trim: true,
    maxlength: [20, 'Vehicle number cannot exceed 20 characters']
  },
  licenseNumber: {
    type: String,
    required: [true, 'License number is required'],
    trim: true,
    maxlength: [30, 'License number cannot exceed 30 characters']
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
  avatar: {
    type: String,
    default: ''
  },
  address: {
    type: String,
    maxlength: [200, 'Address cannot exceed 200 characters']
  },
  emergencyContact: {
    name: String,
    phone: String,
    relationship: String
  },
  isActive: {
    type: Boolean,
    default: true
  },
  joinedDate: {
    type: Date,
    default: Date.now
  },
  lastDeliveryTime: {
    type: Date
  }
}, {
  timestamps: true
});

// Index for efficient queries
deliveryPersonSchema.index({ email: 1 });
deliveryPersonSchema.index({ isAvailable: 1 });
deliveryPersonSchema.index({ isActive: 1 });

// Method to check if delivery person can take more orders
deliveryPersonSchema.methods.canTakeMoreOrders = function() {
  return this.isAvailable && this.isActive && this.activeDeliveries < this.maxDeliveries;
};

// Method to update rating
deliveryPersonSchema.methods.updateRating = function(newRating) {
  // Simple average rating calculation (you might want to make this more sophisticated)
  this.rating = (this.rating + newRating) / 2;
  return this.save();
};

// Method to increment delivery count
deliveryPersonSchema.methods.incrementDeliveryCount = function() {
  this.totalDeliveries += 1;
  this.lastDeliveryTime = new Date();
  return this.save();
};

// Static method to find available delivery persons
deliveryPersonSchema.statics.findAvailable = function() {
  return this.find({
    isActive: true,
    isAvailable: true,
    $expr: { $lt: ['$activeDeliveries', '$maxDeliveries'] }
  }).sort({ rating: -1, totalDeliveries: 1 });
};

module.exports = mongoose.model('DeliveryPerson', deliveryPersonSchema);
