const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
  food: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    ref: 'Food'
  },
  quantity: {
    type: Number,
    required: true,
    min: [1, 'Quantity must be at least 1']
  },
  price: {
    type: Number,
    required: true,
    min: [0, 'Price cannot be negative']
  },
  specialInstructions: {
    type: String,
    maxlength: [200, 'Special instructions cannot exceed 200 characters']
  }
});

const orderSchema = new mongoose.Schema({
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
  items: [orderItemSchema],
  totalPrice: {
    type: Number,
    required: [true, 'Total price is required'],
    min: [0, 'Total price cannot be negative']
  },
  orderType: {
    type: String,
    enum: ['delivery', 'pickup'],
    required: [true, 'Order type is required']
  },
  deliveryAddress: {
    type: String,
    required: function() {
      return this.orderType === 'delivery';
    },
    maxlength: [200, 'Address cannot exceed 200 characters']
  },
  specialInstructions: {
    type: String,
    maxlength: [500, 'Special instructions cannot exceed 500 characters']
  },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'preparing', 'ready', 'delivering', 'completed', 'cancelled'],
    default: 'pending'
  },
  paymentMethod: {
    type: String,
    enum: ['card', 'paypal', 'apple', 'google', 'cash'],
    required: [true, 'Payment method is required']
  },
  paymentStatus: {
    type: String,
    enum: ['pending', 'paid', 'failed', 'refunded'],
    default: 'pending'
  },
  deliveryFee: {
    type: Number,
    default: 0
  },
  deliveryPerson: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'DeliveryPerson'
  },
  deliveryInstructions: {
    type: String,
    maxlength: [300, 'Delivery instructions cannot exceed 300 characters']
  },
  estimatedDeliveryTime: {
    type: Date
  },
  actualDeliveryTime: {
    type: Date
  },
  tax: {
    type: Number,
    default: 0
  },
  deliveryPartner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'DeliveryPartner'
  },
  trackingNumber: {
    type: String,
    unique: true,
    sparse: true
  },
  orderNumber: {
    type: String,
    unique: true,
    required: true
  }
}, {
  timestamps: true
});

// Generate tracking number and order number
orderSchema.pre('save', function(next) {
  if (this.isNew) {
    // Generate tracking number
    if (!this.trackingNumber) {
      this.trackingNumber = 'FD' + Date.now() + Math.random().toString(36).substr(2, 5).toUpperCase();
    }
    
    // Generate order number
    if (!this.orderNumber) {
      const date = new Date();
      const year = date.getFullYear().toString().slice(-2);
      const month = (date.getMonth() + 1).toString().padStart(2, '0');
      const day = date.getDate().toString().padStart(2, '0');
      const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
      this.orderNumber = `ORD${year}${month}${day}${random}`;
    }
  }
  next();
});

// Calculate estimated delivery time
orderSchema.methods.calculateEstimatedDeliveryTime = async function() {
  const restaurant = await mongoose.model('Restaurant').findById(this.restaurant);
  if (restaurant && restaurant.deliveryTime) {
    const [min, max] = restaurant.deliveryTime.split('-').map(Number);
    const avgTime = (min + max) / 2;
    this.estimatedDeliveryTime = new Date(Date.now() + avgTime * 60 * 1000);
    return this.save();
  }
  return this;
};

// Update restaurant and user order statistics
orderSchema.methods.updateOrderStats = async function() {
  if (this.status === 'completed') {
    const User = mongoose.model('User');
    const Restaurant = mongoose.model('Restaurant');
    
    await User.findByIdAndUpdate(this.user, { $inc: { orderCount: 1, totalSpent: this.totalPrice } });
    await Restaurant.findByIdAndUpdate(this.restaurant, { $inc: { orderCount: 1, totalRevenue: this.totalPrice } });
    
    // Update user average order
    const user = await User.findById(this.user);
    if (user.orderCount > 0) {
      user.averageOrder = user.totalSpent / user.orderCount;
      await user.save();
    }
  }
};

// Index for better performance
orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ restaurant: 1, status: 1 });
orderSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('Order', orderSchema);
