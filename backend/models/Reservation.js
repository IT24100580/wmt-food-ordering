const mongoose = require('mongoose');

const reservationSchema = new mongoose.Schema({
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
  date: {
    type: Date,
    required: [true, 'Date is required']
  },
  time: {
    type: Date,
    required: [true, 'Time is required']
  },
  guests: {
    type: Number,
    required: [true, 'Number of guests is required'],
    min: [1, 'At least 1 guest is required'],
    max: [10, 'Maximum 10 guests allowed']
  },
  specialRequests: {
    type: String,
    maxlength: [500, 'Special requests cannot exceed 500 characters']
  },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'cancelled', 'completed'],
    default: 'pending'
  },
  tableNumber: {
    type: String
  },
  occasion: {
    type: String,
    enum: ['birthday', 'anniversary', 'business', 'date', 'family', 'friends', 'other']
  },
  contactPhone: {
    type: String,
    required: [true, 'Contact phone is required'],
    match: [/^\d{10,15}$/, 'Please enter a valid phone number']
  },
  confirmationCode: {
    type: String,
    unique: true,
    sparse: true
  },
  reminderSent: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

// Generate confirmation code
reservationSchema.pre('save', function(next) {
  if (this.isNew && !this.confirmationCode) {
    this.confirmationCode = 'RSV' + Date.now().toString(36).substr(-6).toUpperCase();
  }
  next();
});

// Combine date and time for easier querying
reservationSchema.virtual('dateTime').get(function() {
  const dateTime = new Date(this.date);
  dateTime.setHours(this.time.getHours());
  dateTime.setMinutes(this.time.getMinutes());
  return dateTime;
});

// Index for better performance
reservationSchema.index({ restaurant: 1, date: 1, time: 1 });
reservationSchema.index({ user: 1, status: 1 });
reservationSchema.index({ date: 1, status: 1 });

module.exports = mongoose.model('Reservation', reservationSchema);
