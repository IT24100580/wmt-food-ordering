const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const Order = require('../models/Order');
const User = require('../models/User');
const Restaurant = require('../models/Restaurant');
const Food = require('../models/Food');
const router = express.Router();

// Middleware to verify user token
const verifyUser = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'No token provided'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.userId);

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token or user not found'
      });
    }

    req.user = user;
    next();
  } catch (error) {
    res.status(401).json({
      success: false,
      message: 'Invalid token'
    });
  }
};

// Middleware to verify admin token
const verifyAdmin = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'No token provided'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const Admin = require('../models/Admin');
    const adminUser = await Admin.findById(decoded.adminId);

    if (!adminUser || !adminUser.isActive || !adminUser.hasPermission('orders')) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized access'
      });
    }

    req.admin = adminUser;
    next();
  } catch (error) {
    res.status(401).json({
      success: false,
      message: 'Invalid token'
    });
  }
};

// @route   GET /api/orders
// @desc    Get all orders (admin) or user orders (user)
// @access  Private
router.get('/', async (req, res) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    console.log('Orders API - Token received:', token ? 'yes' : 'no');
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'No token provided'
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
      console.log('Orders API - Token decoded:', decoded);
    } catch (jwtError) {
      console.error('JWT verification error:', jwtError.message);
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired token'
      });
    }
    
    // Check if it's an admin or user token
    const admin = await require('../models/Admin').findById(decoded.adminId);
    const user = await User.findById(decoded.userId);
    
    console.log('Orders API - Admin found:', admin ? 'yes' : 'no');
    console.log('Orders API - User found:', user ? 'yes' : 'no');
    
    if (admin) {
      console.log('Orders API - Admin active:', admin.isActive);
      console.log('Orders API - Admin permissions:', admin.permissions);
      console.log('Orders API - Has orders permission:', admin.hasPermission('orders'));
    }

    let orders;
    
    if (admin && admin.isActive && admin.hasPermission('orders')) {
      console.log('Orders API - Admin access granted');
      // Admin can see all orders
      const { page = 1, limit = 10, status } = req.query;
      let query = {};
      
      if (status) {
        query.status = status;
      }
      
      console.log('Orders API - Query:', query);
      console.log('Orders API - Page:', page, 'Limit:', limit);
      
      orders = await Order.find(query)
        .populate('user', 'name email phone')
        .populate('restaurant', 'name address phone')
        .populate('items.food', 'name price')
        .limit(limit * 1)
        .skip((page - 1) * limit)
        .sort({ createdAt: -1 });

      const total = await Order.countDocuments(query);
      
      console.log('Orders API - Found orders:', orders.length);
      console.log('Orders API - Total orders:', total);

      return res.json({
        success: true,
        data: orders, // Return orders directly, not nested
        pagination: {
          current: page,
          pages: Math.ceil(total / limit),
          total
        }
      });
    } else if (user && user.isActive) {
      // User can only see their own orders
      orders = await Order.find({ user: user._id })
        .populate('restaurant', 'name address phone')
        .populate('items.food', 'name price')
        .sort({ createdAt: -1 });

      return res.json({
        success: true,
        data: orders
      });
    } else {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized access'
      });
    }
  } catch (error) {
    console.error('Get orders error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching orders'
    });
  }
});

// @route   GET /api/orders/user/:userId
// @desc    Get orders by user ID (admin or user owner)
// @access  Private
router.get('/user/:userId', async (req, res) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'No token provided'
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (jwtError) {
      console.error('JWT verification error:', jwtError.message);
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired token'
      });
    }
    
    // Check if it's an admin or user token
    const admin = await require('../models/Admin').findById(decoded.adminId);
    const user = await User.findById(decoded.userId);
    
    console.log('User orders API - Admin found:', admin ? 'yes' : 'no');
    console.log('User orders API - User found:', user ? 'yes' : 'no');
    console.log('User orders API - Requested userId:', req.params.userId);
    console.log('User orders API - Token userId:', user?._id);
    
    // Allow access if:
    // 1. Admin with orders permission
    // 2. User requesting their own orders
    if (admin && admin.isActive && admin.hasPermission('orders')) {
      console.log('User orders API - Admin access granted');
      // Admin can see any user's orders
      const orders = await Order.find({ user: req.params.userId })
        .populate('restaurant', 'name address phone')
        .populate('items.food', 'name price')
        .sort({ createdAt: -1 });

      res.json({
        success: true,
        data: orders
      });
    } else if (user && user.isActive && user._id.toString() === req.params.userId) {
      console.log('User orders API - User access granted');
      // User can see their own orders
      const orders = await Order.find({ user: req.params.userId })
        .populate('restaurant', 'name address phone')
        .populate('items.food', 'name price')
        .sort({ createdAt: -1 });

      res.json({
        success: true,
        data: orders
      });
    } else {
      console.log('User orders API - Access denied');
      return res.status(401).json({
        success: false,
        message: 'Unauthorized access'
      });
    }
  } catch (error) {
    console.error('Get user orders error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching user orders'
    });
  }
});

// @route   DELETE /api/orders/:id
// @desc    Delete an order (admin only or user owner)
// @access  Private
router.delete('/:id', async (req, res) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'No token provided'
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (jwtError) {
      console.error('JWT verification error:', jwtError.message);
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired token'
      });
    }
    
    // Check if it's an admin or user token
    const admin = await require('../models/Admin').findById(decoded.adminId);
    const user = await User.findById(decoded.userId);
    
    // Find the order
    const order = await Order.findById(req.params.id);
    
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }
    
    console.log('Delete order API - Admin found:', admin ? 'yes' : 'no');
    console.log('Delete order API - User found:', user ? 'yes' : 'no');
    console.log('Delete order API - Order user:', order.user);
    console.log('Delete order API - Token userId:', user?._id);
    console.log('Delete order API - Order status:', order.status);
    
    // Allow deletion if:
    // 1. Admin with orders permission
    // 2. User requesting their own order (only if order is pending or cancelled)
    if (admin && admin.isActive && admin.hasPermission('orders')) {
      console.log('Delete order API - Admin access granted');
      // Admin can delete any order
      await Order.findByIdAndDelete(req.params.id);
      
      res.json({
        success: true,
        message: 'Order deleted successfully'
      });
    } else if (user && user.isActive && user._id.toString() === order.user.toString()) {
      // Users can only delete their own orders if they are pending or cancelled
      if (order.status === 'pending' || order.status === 'cancelled') {
        console.log('Delete order API - User access granted');
        await Order.findByIdAndDelete(req.params.id);
        
        res.json({
          success: true,
          message: 'Order deleted successfully'
        });
      } else {
        return res.status(403).json({
          success: false,
          message: 'Cannot delete order that is already processed'
        });
      }
    } else {
      console.log('Delete order API - Access denied');
      return res.status(401).json({
        success: false,
        message: 'Unauthorized access'
      });
    }
  } catch (error) {
    console.error('Delete order error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error deleting order'
    });
  }
});

// @route   GET /api/orders/:id
// @desc    Get order by ID
// @access  Private
router.get('/:id', async (req, res) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'No token provided'
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (jwtError) {
      console.error('JWT verification error:', jwtError.message);
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired token'
      });
    }
    
    // Check if it's an admin or user token
    const admin = await require('../models/Admin').findById(decoded.adminId);
    const user = await User.findById(decoded.userId);

    let order;
    
    if (admin && admin.isActive && admin.hasPermission('orders')) {
      // Admin can see any order
      order = await Order.findById(req.params.id)
        .populate('user', 'name email phone address')
        .populate('restaurant', 'name address phone')
        .populate('items.food', 'name price description');
    } else if (user && user.isActive) {
      // User can only see their own orders
      order = await Order.findOne({ _id: req.params.id, user: user._id })
        .populate('restaurant', 'name address phone')
        .populate('items.food', 'name price description');
    } else {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized access'
      });
    }

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    res.json({
      success: true,
      data: order
    });
  } catch (error) {
    console.error('Get order error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching order'
    });
  }
});

// @route   POST /api/orders
// @desc    Create a new order
// @access  Private (User only)
router.post('/', verifyUser, [
  body('items').isArray({ min: 1 }).withMessage('Order must contain at least one item'),
  body('items.*.food').isMongoId().withMessage('Valid food ID is required'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
  body('orderType').isIn(['delivery', 'pickup']).withMessage('Order type must be delivery or pickup'),
  body('deliveryAddress').if(body('orderType').equals('delivery')).notEmpty().withMessage('Delivery address is required for delivery orders'),
  body('paymentMethod').isIn(['card', 'paypal', 'apple', 'google', 'cash']).withMessage('Valid payment method is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { items, orderType, deliveryAddress, specialInstructions, paymentMethod } = req.body;

    // Validate food items and calculate total
    let totalPrice = 0;
    const validatedItems = [];

    for (const item of items) {
      const food = await Food.findById(item.food);
      if (!food || !food.isAvailable) {
        return res.status(400).json({
          success: false,
          message: `Food item not found or unavailable: ${item.food}`
        });
      }

      const itemTotal = food.price * item.quantity;
      totalPrice += itemTotal;

      validatedItems.push({
        food: food._id,
        quantity: item.quantity,
        price: food.price,
        specialInstructions: item.specialInstructions
      });
    }

    // Calculate totals
    const deliveryFee = orderType === 'delivery' ? 2.99 : 0;
    const tax = totalPrice * 0.08;
    const finalTotal = totalPrice + deliveryFee + tax;

    // Generate order number and tracking number
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    const orderNumber = `ORD${year}${month}${day}${random}`;
    const trackingNumber = 'FD' + Date.now() + Math.random().toString(36).substr(2, 5).toUpperCase();

    // Create order
    console.log('Creating order with data:', {
      user: req.user._id,
      restaurant: validatedItems[0].food,
      items: validatedItems,
      totalPrice: finalTotal,
      orderType,
      deliveryAddress,
      specialInstructions,
      paymentMethod,
      deliveryFee,
      tax,
      orderNumber,
      trackingNumber
    });

    const order = new Order({
      user: req.user._id,
      restaurant: validatedItems[0].food, // Use first item's restaurant
      items: validatedItems,
      totalPrice: finalTotal,
      orderType,
      deliveryAddress: orderType === 'delivery' ? deliveryAddress : null,
      specialInstructions,
      paymentMethod,
      deliveryFee,
      tax,
      orderNumber,
      trackingNumber
    });

    console.log('Order object created, saving...');

    await order.save();
    console.log('Order saved successfully:', {
      orderId: order._id,
      orderNumber: order.orderNumber,
      userId: order.user,
      status: order.status,
      totalPrice: order.totalPrice
    });

    // Update user order statistics
    await req.user.updateOrderStats(finalTotal);

    // Update restaurant order statistics
    const restaurant = await Restaurant.findById(validatedItems[0].food);
    if (restaurant) {
      await restaurant.updateOrderStats(finalTotal);
    }

    // Update food item order statistics
    for (const item of validatedItems) {
      const food = await Food.findById(item.food);
      if (food) {
        await food.updateOrderStats(item.quantity);
      }
    }

    // Calculate estimated delivery time
    await order.calculateEstimatedDeliveryTime();

    console.log('Order creation completed, fetching populated order...');
    const populatedOrder = await Order.findById(order._id)
      .populate('user', 'name email phone')
      .populate('restaurant', 'name address phone')
      .populate('items.food', 'name price');
    
    console.log('Populated order:', populatedOrder);

    res.status(201).json({
      success: true,
      message: 'Order created successfully',
      data: populatedOrder
    });
  } catch (error) {
    console.error('Create order error:', error);
    console.error('Error stack:', error.stack);
    console.error('Error details:', {
      message: error.message,
      name: error.name,
      body: req.body,
      user: req.user ? req.user._id : 'no user'
    });
    res.status(500).json({
      success: false,
      message: 'Server error creating order',
      error: error.message
    });
  }
});

// @route   PUT /api/orders/:id/status
// @desc    Update order status
// @access  Private (Admin only)
router.put('/:id/status', verifyAdmin, [
  body('status').isIn(['pending', 'confirmed', 'preparing', 'ready', 'delivering', 'completed', 'cancelled']).withMessage('Valid status is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { status } = req.body;

    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { 
        status,
        actualDeliveryTime: status === 'completed' ? new Date() : undefined
      },
      { new: true }
    ).populate('user', 'name email')
     .populate('restaurant', 'name address phone');

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Update statistics if order is completed
    if (status === 'completed') {
      await order.updateOrderStats();
    }

    res.json({
      success: true,
      message: 'Order status updated successfully',
      data: order
    });
  } catch (error) {
    console.error('Update order status error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating order status'
    });
  }
});

module.exports = router;
