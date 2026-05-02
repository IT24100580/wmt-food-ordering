const mongoose = require('mongoose');

const tableReservationSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    required: [true, 'User is required'],
    ref: 'User'
  },
  restaurant: {
    type: mongoose.Schema.Types.ObjectId,
    required: [true, 'Restaurant is required'],
    ref: 'Restaurant'
  },
  tableNumber: {
    type: String,
    required: [true, 'Table number is required'],
    trim: true
  },
  partySize: {
    type: Number,
    required: [true, 'Party size is required'],
    min: [1, 'Party size must be at least 1'],
    max: [20, 'Party size cannot exceed 20']
  },
  reservationDate: {
    type: Date,
    required: [true, 'Reservation date is required']
  },
  reservationTime: {
    type: String,
    required: [true, 'Reservation time is required'],
    match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Please enter a valid time in HH:MM format']
  },
  duration: {
    type: Number,
    default: 120, // Default 2 hours in minutes
    min: [30, 'Duration must be at least 30 minutes'],
    max: [240, 'Duration cannot exceed 4 hours']
  },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'seated', 'completed', 'cancelled', 'no-show'],
    default: 'pending'
  },
  specialRequests: {
    type: String,
    maxlength: [500, 'Special requests cannot exceed 500 characters']
  },
  occasion: {
    type: String,
    enum: ['birthday', 'anniversary', 'business', 'date', 'family', 'friends', 'other'],
    default: 'other'
  },
  customerName: {
    type: String,
    required: [true, 'Customer name is required'],
    trim: true,
    maxlength: [50, 'Customer name cannot exceed 50 characters']
  },
  customerPhone: {
    type: String,
    required: [true, 'Customer phone is required'],
    match: [/^[0-9]{10}$/, 'Please enter a valid 10-digit phone number']
  },
  customerEmail: {
    type: String,
    lowercase: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please enter a valid email']
  },
  notes: {
    type: String,
    maxlength: [1000, 'Notes cannot exceed 1000 characters']
  },
  confirmationCode: {
    type: String,
    unique: true,
    required: true
  },
  reminderSent: {
    type: Boolean,
    default: false
  },
  arrivedTime: {
    type: Date
  },
  completedTime: {
    type: Date
  },
  cancelledReason: {
    type: String,
    maxlength: [200, 'Cancellation reason cannot exceed 200 characters']
  },
  cancelledBy: {
    type: String,
    enum: ['user', 'restaurant', 'system'],
    default: 'user'
  }
}, {
  timestamps: true
});

// Index for efficient queries
tableReservationSchema.index({ restaurant: 1, reservationDate: 1, reservationTime: 1 });
tableReservationSchema.index({ user: 1 });
tableReservationSchema.index({ status: 1 });
tableReservationSchema.index({ confirmationCode: 1 });

// Pre-save middleware to generate confirmation code
tableReservationSchema.pre('save', function(next) {
  if (this.isNew && !this.confirmationCode) {
    this.confirmationCode = this.generateConfirmationCode();
  }
  next();
});

// Method to generate confirmation code
tableReservationSchema.methods.generateConfirmationCode = function() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
};

// Method to check if time slot is available
tableReservationSchema.statics.isTimeSlotAvailable = async function(restaurantId, date, time, tableNumber, excludeReservationId = null) {
  const query = {
    restaurant: restaurantId,
    reservationDate: new Date(date),
    tableNumber: tableNumber,
    status: { $in: ['pending', 'confirmed', 'seated'] }
  };
  
  if (excludeReservationId) {
    query._id = { $ne: excludeReservationId };
  }
  
  const existingReservations = await this.find(query);
  
  for (const reservation of existingReservations) {
    const existingTime = new Date(`2000-01-01T${reservation.reservationTime}:00`);
    const newTime = new Date(`2000-01-01T${time}:00`);
    
    const existingEnd = new Date(existingTime.getTime() + reservation.duration * 60000);
    const newEnd = new Date(newTime.getTime() + 120 * 60000); // Default 2 hours
    
    // Check if time slots overlap
    if (newTime < existingEnd && newEnd > existingTime) {
      return false;
    }
  }
  
  return true;
};

// Static method to get available tables
tableReservationSchema.statics.getAvailableTables = async function(restaurantId, date, time, partySize) {
  // Handle both string and ObjectId restaurantId
  const query = { restaurant: restaurantId };
  
  const allTables = await this.distinct('tableNumber', query);
  const availableTables = [];
  
  for (const tableNumber of allTables) {
    const isAvailable = await this.isTimeSlotAvailable(restaurantId, date, time, tableNumber);
    if (isAvailable) {
      availableTables.push(tableNumber);
    }
  }
  
  return availableTables;
};

// Method to confirm reservation
tableReservationSchema.methods.confirm = function() {
  this.status = 'confirmed';
  return this.save();
};

// Method to seat reservation
tableReservationSchema.methods.seat = function() {
  this.status = 'seated';
  this.arrivedTime = new Date();
  return this.save();
};

// Method to complete reservation
tableReservationSchema.methods.complete = function() {
  this.status = 'completed';
  this.completedTime = new Date();
  return this.save();
};

// Method to cancel reservation
tableReservationSchema.methods.cancel = function(reason, cancelledBy = 'user') {
  this.status = 'cancelled';
  this.cancelledReason = reason;
  this.cancelledBy = cancelledBy;
  return this.save();
};

module.exports = mongoose.model('TableReservation', tableReservationSchema);
