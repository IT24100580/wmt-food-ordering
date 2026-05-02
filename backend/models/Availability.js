const mongoose = require('mongoose');

const availabilitySchema = new mongoose.Schema({
  deliveryPerson: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Delivery person is required']
  },
  date: {
    type: Date,
    required: [true, 'Date is required']
  },
  shifts: [{
    startTime: {
      type: String,
      required: true,
      match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Please enter a valid time in HH:MM format']
    },
    endTime: {
      type: String,
      required: true,
      match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Please enter a valid time in HH:MM format']
    },
    maxDeliveries: {
      type: Number,
      default: 3,
      min: [1, 'Max deliveries must be at least 1'],
      max: [10, 'Max deliveries cannot exceed 10']
    },
    isAvailable: {
      type: Boolean,
      default: true
    }
  }],
  recurring: {
    type: Boolean,
    default: false
  },
  recurringPattern: {
    daysOfWeek: [{
      type: String,
      enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
    }],
    startDate: {
      type: Date
    },
    endDate: {
      type: Date
    }
  },
  exceptions: [{
    date: Date,
    isAvailable: Boolean,
    reason: String
  }],
  preferences: {
    preferredAreas: [{
      type: String,
      maxlength: [50, 'Area name cannot exceed 50 characters']
    }],
    avoidedAreas: [{
      type: String,
      maxlength: [50, 'Area name cannot exceed 50 characters']
    }],
    maxDeliveryDistance: {
      type: Number,
      default: 10,
      min: [1, 'Max delivery distance must be at least 1 km'],
      max: [50, 'Max delivery distance cannot exceed 50 km']
    },
    preferredOrderTypes: [{
      type: String,
      enum: ['delivery', 'pickup', 'both']
    }],
    breakTimes: [{
      startTime: String,
      endTime: String,
      reason: String
    }]
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Index for efficient queries
availabilitySchema.index({ deliveryPerson: 1, date: 1 });
availabilitySchema.index({ date: 1 });
availabilitySchema.index({ 'deliveryPerson': 1, 'recurring': true });

// Pre-save middleware to validate shifts
availabilitySchema.pre('save', function(next) {
  // Validate that end times are after start times
  this.shifts.forEach(shift => {
    const start = new Date(`2000-01-01T${shift.startTime}:00`);
    const end = new Date(`2000-01-01T${shift.endTime}:00`);
    
    if (end <= start) {
      return next(new Error('End time must be after start time'));
    }
  });
  
  next();
});

// Static method to find availability for a delivery person on a specific date
availabilitySchema.statics.findAvailability = async function(deliveryPersonId, date) {
  const targetDate = new Date(date);
  targetDate.setHours(0, 0, 0, 0);
  
  // Check for specific date availability
  let availability = await this.findOne({
    deliveryPerson: deliveryPersonId,
    date: targetDate,
    isActive: true
  });
  
  // If no specific availability, check recurring patterns
  if (!availability) {
    const dayOfWeek = targetDate.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
    
    availability = await this.findOne({
      deliveryPerson: deliveryPersonId,
      recurring: true,
      'recurringPattern.daysOfWeek': dayOfWeek,
      'recurringPattern.startDate': { $lte: targetDate },
      $or: [
        { 'recurringPattern.endDate': { $gte: targetDate } },
        { 'recurringPattern.endDate': { $exists: false } }
      ],
      isActive: true
    });
    
    // Check for exceptions on recurring availability
    if (availability) {
      const exception = availability.exceptions.find(exc => {
        const excDate = new Date(exc.date);
        excDate.setHours(0, 0, 0, 0);
        return excDate.getTime() === targetDate.getTime();
      });
      
      if (exception) {
        availability.shifts = [{
          startTime: '00:00',
          endTime: '23:59',
          maxDeliveries: 0,
          isAvailable: exception.isAvailable
        }];
      }
    }
  }
  
  return availability;
};

// Static method to find available delivery persons for a specific time
availabilitySchema.statics.findAvailableDeliveryPersons = async function(date, time, area = null) {
  const targetDate = new Date(date);
  targetDate.setHours(0, 0, 0, 0);
  
  const query = {
    isActive: true,
    $or: [
      // Specific date availability
      { date: targetDate },
      // Recurring availability
      {
        recurring: true,
        'recurringPattern.daysOfWeek': targetDate.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase(),
        'recurringPattern.startDate': { $lte: targetDate },
        $or: [
          { 'recurringPattern.endDate': { $gte: targetDate } },
          { 'recurringPattern.endDate': { $exists: false } }
        ]
      }
    ]
  };
  
  const availabilities = await this.find(query)
    .populate('deliveryPerson', 'name email phone deliveryProfile')
    .lean();
  
  // Filter by time and area
  const availablePersons = [];
  
  for (const availability of availabilities) {
    // Check if the requested time falls within any available shift
    const isTimeAvailable = availability.shifts.some(shift => {
      if (!shift.isAvailable) return false;
      
      const shiftStart = new Date(`2000-01-01T${shift.startTime}:00`);
      const shiftEnd = new Date(`2000-01-01T${shift.endTime}:00`);
      const requestedTime = new Date(`2000-01-01T${time}:00`);
      
      return requestedTime >= shiftStart && requestedTime <= shiftEnd;
    });
    
    // Check area preferences
    let isAreaAvailable = true;
    if (area && availability.preferences.avoidedAreas.length > 0) {
      isAreaAvailable = !availability.preferences.avoidedAreas.some(avoidedArea => 
        area.toLowerCase().includes(avoidedArea.toLowerCase()) ||
        avoidedArea.toLowerCase().includes(area.toLowerCase())
      );
    }
    
    if (isTimeAvailable && isAreaAvailable) {
      // Check for exceptions on this date
      const exception = availability.exceptions.find(exc => {
        const excDate = new Date(exc.date);
        excDate.setHours(0, 0, 0, 0);
        return excDate.getTime() === targetDate.getTime();
      });
      
      if (!exception || exception.isAvailable) {
        availablePersons.push({
          deliveryPerson: availability.deliveryPerson,
          maxDeliveries: Math.max(...availability.shifts.map(s => s.maxDeliveries)),
          preferences: availability.preferences,
          shifts: availability.shifts
        });
      }
    }
  }
  
  return availablePersons;
};

// Static method to get availability calendar for a delivery person
availabilitySchema.statics.getAvailabilityCalendar = async function(deliveryPersonId, startDate, endDate) {
  const start = new Date(startDate);
  const end = new Date(endDate);
  const calendar = {};
  
  for (let date = new Date(start); date <= end; date.setDate(date.getDate() + 1)) {
    const availability = await this.findAvailability(deliveryPersonId, new Date(date));
    calendar[date.toISOString().split('T')[0]] = availability;
  }
  
  return calendar;
};

module.exports = mongoose.model('Availability', availabilitySchema);
