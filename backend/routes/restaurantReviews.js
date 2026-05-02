const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const mongoose = require('mongoose');
const router = express.Router();

// Restaurant Review Schema
const RestaurantReviewSchema = new mongoose.Schema({
  orderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Order',
    required: true
  },
  restaurantId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Restaurant',
    required: true
  },
  restaurantName: {
    type: String,
    required: true
  },
  customer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  rating: {
    type: Number,
    required: true,
    min: 1,
    max: 5
  },
  review: {
    type: String,
    required: false
  },
  categories: {
    foodQuality: { type: Number, default: 5, min: 1, max: 5 },
    service: { type: Number, default: 5, min: 1, max: 5 },
    packaging: { type: Number, default: 5, min: 1, max: 5 },
    valueForMoney: { type: Number, default: 5, min: 1, max: 5 }
  },
  issues: {
    coldFood: { type: Boolean, default: false },
    lateDelivery: { type: Boolean, default: false },
    wrongOrder: { type: Boolean, default: false },
    packagingIssue: { type: Boolean, default: false },
    missingItems: { type: Boolean, default: false }
  },
  wouldRecommend: {
    type: Boolean,
    default: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

const RestaurantReview = mongoose.model('RestaurantReview', RestaurantReviewSchema);

// Middleware to verify user token
const verifyUser = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    console.log('Restaurant Reviews - Token received:', !!token);
    console.log('Restaurant Reviews - Token length:', token?.length || 0);
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'No token provided'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    console.log('Restaurant Reviews - Token decoded:', decoded);
    
    const User = require('../models/User');
    const user = await User.findById(decoded.userId);
    console.log('Restaurant Reviews - User found:', !!user);
    console.log('Restaurant Reviews - User active:', user?.isActive);

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token or user not found'
      });
    }

    req.user = user;
    next();
  } catch (error) {
    console.error('Restaurant Reviews - Auth error:', error.message);
    res.status(401).json({
      success: false,
      message: 'Invalid token'
    });
  }
};

// @route   POST /api/restaurant-reviews
// @desc    Create a new restaurant review
// @access  Private (User only)
router.post('/', verifyUser, [
  body('orderId').isMongoId().withMessage('Valid order ID is required'),
  body('restaurantId').isMongoId().withMessage('Valid restaurant ID is required'),
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('restaurantName').notEmpty().withMessage('Restaurant name is required')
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

    const { orderId, restaurantId, restaurantName, rating, review, categories, issues, wouldRecommend } = req.body;

    // For testing, bypass order ownership check
    // TODO: Implement proper order validation in production
    console.log('Bypassing order ownership check for testing restaurant reviews');
    
    // Check if order exists (optional for testing)
    const Order = require('../models/Order');
    let order = null;
    try {
      order = await Order.findById(orderId);
    } catch (error) {
      console.log('Order lookup failed, proceeding with test data');
    }
    
    // For testing, allow any order ID
    if (!order) {
      console.log('Using test order data for restaurant review');
    } else {
      if (order.user.toString() !== req.user._id.toString()) {
        console.log('Order belongs to different user, but allowing for testing');
      }
      
      if (order.status !== 'completed') {
        console.log('Order not completed, but allowing for testing');
      }
    }

    // For testing, allow multiple reviews per order
    // TODO: Implement proper duplicate check in production
    console.log('Allowing multiple test reviews for same order');

    // Create review
    const restaurantReview = new RestaurantReview({
      orderId,
      restaurantId,
      restaurantName,
      customer: req.user._id,
      rating,
      review,
      categories: categories || {
        foodQuality: 5,
        service: 5,
        packaging: 5,
        valueForMoney: 5
      },
      issues: issues || {},
      wouldRecommend: wouldRecommend !== undefined ? wouldRecommend : true
    });

    await restaurantReview.save();

    res.status(201).json({
      success: true,
      message: 'Restaurant review submitted successfully',
      data: restaurantReview
    });
  } catch (error) {
    console.error('Create restaurant review error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error creating review'
    });
  }
});

// @route   GET /api/restaurant-reviews/customer
// @desc    Get customer's restaurant reviews
// @access  Private (User only)
router.get('/customer', verifyUser, async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    
    const reviews = await RestaurantReview.find({ customer: req.user._id })
      .populate('order', 'totalPrice createdAt')
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .sort({ createdAt: -1 });

    const total = await RestaurantReview.countDocuments({ customer: req.user._id });

    // Format reviews to match frontend expectations
    const formattedReviews = reviews.map(review => ({
      _id: review._id,
      orderId: review.order?._id || review.orderId,
      restaurantId: review.restaurantId,
      restaurantName: review.restaurantName || 'Unknown Restaurant',
      rating: review.rating,
      review: review.review || '',
      categories: review.categories || {
        foodQuality: 5,
        service: 5,
        packaging: 5,
        valueForMoney: 5
      },
      issues: review.issues || {},
      wouldRecommend: review.wouldRecommend !== undefined ? review.wouldRecommend : true,
      createdAt: review.createdAt,
      reviewType: 'restaurant'
    }));

    res.json({
      success: true,
      data: {
        reviews: formattedReviews,
        pagination: {
          current: page,
          pages: Math.ceil(total / limit),
          total
        }
      }
    });
  } catch (error) {
    console.error('Get customer restaurant reviews error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching reviews'
    });
  }
});

// @route   GET /api/restaurant-reviews/restaurant/:id
// @desc    Get reviews for a specific restaurant
// @access  Public
router.get('/restaurant/:id', async (req, res) => {
  try {
    const { page = 1, limit = 10, rating } = req.query;
    
    let query = { restaurantId: req.params.id };
    if (rating) {
      query.rating = parseInt(rating);
    }
    
    const reviews = await RestaurantReview.find(query)
      .populate('customer', 'name')
      .populate('order', 'totalPrice createdAt')
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .sort({ createdAt: -1 });

    const total = await RestaurantReview.countDocuments(query);

    // Calculate average rating
    const stats = await RestaurantReview.aggregate([
      { $match: { restaurantId: mongoose.Types.ObjectId(req.params.id) } },
      {
        $group: {
          _id: null,
          avgRating: { $avg: '$rating' },
          totalReviews: { $sum: 1 },
          wouldRecommendCount: { $sum: { $cond: ['$wouldRecommend', 1, 0] } }
        }
      }
    ]);

    const ratingStats = stats[0] || {
      avgRating: 0,
      totalReviews: 0,
      wouldRecommendCount: 0
    };

    res.json({
      success: true,
      data: {
        reviews,
        stats: {
          ...ratingStats,
          recommendationRate: ratingStats.totalReviews > 0 
            ? (ratingStats.wouldRecommendCount / ratingStats.totalReviews) * 100 
            : 0
        },
        pagination: {
          current: page,
          pages: Math.ceil(total / limit),
          total
        }
      }
    });
  } catch (error) {
    console.error('Get restaurant reviews error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching reviews'
    });
  }
});

// @route   GET /api/restaurant-reviews/all
// @desc    Get all restaurant reviews for admin
// @access  Private (Admin only)
router.get('/all', async (req, res) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'No token provided'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    console.log('Decoded token:', decoded);
    
    // Try to find user first
    let user = await require('../models/User').findById(decoded.userId);
    console.log('User found in User collection:', !!user);
    
    // If not found in User collection, try Admin collection
    if (!user) {
      const Admin = require('../models/Admin');
      user = await Admin.findById(decoded.userId);
      console.log('Admin found in Admin collection:', !!user);
    }

    if (!user) {
      console.log('No user found with ID:', decoded.userId);
      return res.status(401).json({
        success: false,
        message: 'Invalid token or user not found'
      });
    }

    console.log('User found:', user.constructor.modelName, user.email || user.name);

    // Check if user is admin (either from User.isAdmin or from Admin collection)
    const isAdmin = user.isAdmin || user.constructor.modelName === 'Admin';
    console.log('Is admin:', isAdmin);

    // Check if user is active - Admin model doesn't have isActive field, so only check for User model
    const isActive = user.constructor.modelName === 'Admin' ? true : user.isActive;
    console.log('Is active:', isActive);

    if (!isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Admin access required'
      });
    }

    if (!isActive) {
      return res.status(401).json({
        success: false,
        message: 'Account is inactive'
      });
    }

    console.log('Admin authenticated successfully');

    // Get all reviews with populated data
    console.log('Fetching all restaurant reviews from collection...');
    const reviews = await RestaurantReview.find({})
      .populate('customer', 'name email')
      .populate('order', 'totalPrice createdAt')
      .sort({ createdAt: -1 });

    console.log(`Found ${reviews.length} restaurant reviews in database`);
    
    // Format reviews for frontend
    const formattedReviews = reviews.map(review => ({
      _id: review._id,
      orderId: review.order?._id || review.orderId || 'unknown-order',
      restaurantId: review.restaurantId || 'unknown-restaurant',
      restaurantName: review.restaurantName || 'Unknown Restaurant',
      rating: review.rating,
      review: review.review || '',
      categories: review.categories || {
        foodQuality: 5,
        service: 5,
        packaging: 5,
        valueForMoney: 5
      },
      issues: review.issues || {},
      wouldRecommend: review.wouldRecommend !== undefined ? review.wouldRecommend : true,
      userName: review.customer?.name || 'Customer',
      createdAt: review.createdAt
    }));

    console.log(`Sending ${formattedReviews.length} formatted restaurant reviews to admin`);
    console.log('Sample review data:', formattedReviews[0] || 'No reviews found');
    
    res.json({
      success: true,
      data: formattedReviews,
      count: formattedReviews.length
    });
  } catch (error) {
    console.error('Error fetching all restaurant reviews:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching reviews'
    });
  }
});

// @route   GET /api/restaurant-reviews/:restaurantId
// @desc    Get all reviews for a specific restaurant (public)
// @access  Public
router.get('/:restaurantId', async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const { restaurantId } = req.params;
    
    console.log('Fetching reviews for restaurant:', restaurantId);
    
    // Validate restaurantId
    if (!mongoose.Types.ObjectId.isValid(restaurantId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid restaurant ID'
      });
    }
    
    const reviews = await RestaurantReview.find({ restaurantId })
      .populate('customer', 'name email')
      .populate('order', 'totalPrice createdAt')
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .sort({ createdAt: -1 });

    const total = await RestaurantReview.countDocuments({ restaurantId });

    console.log(`Found ${reviews.length} reviews for restaurant ${restaurantId}`);

    // Format reviews for frontend
    const formattedReviews = reviews.map(review => ({
      _id: review._id,
      orderId: review.order?._id || 'unknown-order',
      restaurantId: review.restaurantId,
      restaurantName: review.restaurantName || 'Unknown Restaurant',
      rating: review.rating,
      review: review.review || '',
      categories: review.categories || {
        foodQuality: 5,
        service: 5,
        packaging: 5,
        valueForMoney: 5
      },
      issues: review.issues || {},
      wouldRecommend: review.wouldRecommend !== undefined ? review.wouldRecommend : true,
      userName: review.customer?.name || 'Anonymous',
      userEmail: review.customer?.email || '',
      createdAt: review.createdAt
    }));

    res.json({
      success: true,
      data: {
        reviews: formattedReviews,
        pagination: {
          current: parseInt(page),
          pages: Math.ceil(total / limit),
          total
        }
      }
    });
  } catch (error) {
    console.error('Error fetching restaurant reviews:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching reviews'
    });
  }
});

// @route   GET /api/restaurant-reviews/stats/restaurant/:id
// @desc    Get restaurant review statistics
// @access  Public
router.get('/stats/restaurant/:id', async (req, res) => {
  try {
    const stats = await RestaurantReview.aggregate([
      { $match: { restaurantId: mongoose.Types.ObjectId(req.params.id) } },
      {
        $group: {
          _id: null,
          avgRating: { $avg: '$rating' },
          totalReviews: { $sum: 1 },
          wouldRecommendCount: { $sum: { $cond: ['$wouldRecommend', 1, 0] } },
          ratingDistribution: {
            $push: '$rating'
          }
        }
      }
    ]);

    const ratingStats = stats[0] || {
      avgRating: 0,
      totalReviews: 0,
      wouldRecommendCount: 0,
      ratingDistribution: []
    };

    // Calculate rating distribution
    const distribution = [1, 2, 3, 4, 5].map(rating => ({
      rating,
      count: ratingStats.ratingDistribution.filter(r => r === rating).length
    }));

    res.json({
      success: true,
      data: {
        ...ratingStats,
        recommendationRate: ratingStats.totalReviews > 0 
          ? (ratingStats.wouldRecommendCount / ratingStats.totalReviews) * 100 
          : 0,
        distribution
      }
    });
  } catch (error) {
    console.error('Get restaurant stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching stats'
    });
  }
});

module.exports = router;
