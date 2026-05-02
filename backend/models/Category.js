const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Category name is required'],
    trim: true,
    maxlength: [50, 'Name cannot exceed 50 characters']
  },
  description: {
    type: String,
    maxlength: [200, 'Description cannot exceed 200 characters']
  },
  restaurant: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Restaurant',
    required: false
  },
  image: {
    type: String,
    default: ''
  },
  isActive: {
    type: Boolean,
    default: true
  },
  foodCount: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

// Update food count
categorySchema.methods.updateFoodCount = async function() {
  const Food = mongoose.model('Food');
  const count = await Food.countDocuments({ category: this.name, isActive: true });
  this.foodCount = count;
  return this.save();
};

module.exports = mongoose.model('Category', categorySchema);
