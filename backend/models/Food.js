const mongoose = require('mongoose');

const foodSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Food name is required'],
    trim: true,
    maxlength: [100, 'Name cannot exceed 100 characters']
  },
  description: {
    type: String,
    maxlength: [500, 'Description cannot exceed 500 characters']
  },
  price: {
    type: Number,
    required: [true, 'Price is required'],
    min: [0, 'Price cannot be negative']
  },
  category: {
    type: String,
    required: [true, 'Category is required'],
    ref: 'Category'
  },
  restaurant: {
    type: mongoose.Schema.Types.ObjectId,
    required: [true, 'Restaurant is required'],
    ref: 'Restaurant'
  },
  image: {
    type: String,
    default: ''
  },
  isAvailable: {
    type: Boolean,
    default: true
  },
  ingredients: [{
    type: String,
    trim: true
  }],
  allergens: [{
    type: String,
    trim: true
  }],
  nutritionalInfo: {
    calories: Number,
    protein: Number,
    carbs: Number,
    fat: Number,
    fiber: Number
  },
  orderCount: {
    type: Number,
    default: 0
  },
  rating: {
    type: Number,
    min: 0,
    max: 5,
    default: 0
  },
  reviewCount: {
    type: Number,
    default: 0
  },
  preparationTime: {
    type: String,
    default: '15-20'
  },
  spicyLevel: {
    type: Number,
    min: 0,
    max: 3,
    default: 0
  }
}, {
  timestamps: true
});

// Update order statistics
foodSchema.methods.updateOrderStats = async function(quantity = 1) {
  this.orderCount += quantity;
  return this.save();
};

// Calculate average rating
foodSchema.methods.updateRating = async function() {
  const Review = mongoose.model('Review');
  const reviews = await Review.find({ food: this._id });
  
  if (reviews.length > 0) {
    const totalRating = reviews.reduce((sum, review) => sum + review.rating, 0);
    this.rating = totalRating / reviews.length;
    this.reviewCount = reviews.length;
    return this.save();
  }
  
  return this;
};

// Index for better performance
foodSchema.index({ restaurant: 1, category: 1 });
foodSchema.index({ name: 'text', description: 'text' });

module.exports = mongoose.model('Food', foodSchema);
