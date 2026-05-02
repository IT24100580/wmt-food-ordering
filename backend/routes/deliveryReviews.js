const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const DeliveryReview = require('../models/DeliveryReview');
const Order = require('../models/Order');
const User = require('../models/User');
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
    const User = require('../models/User');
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

// @route   POST /api/delivery-reviews
// @desc    Create a new delivery review
// @access  Private (User only)
router.post('/', verifyUser, [
  body('orderId').isMongoId().withMessage('Valid order ID is required'),
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('deliveryTime.actual').isInt({ min: 1 }).withMessage('Actual delivery time is required'),
  body('deliveryTime.estimated').isInt({ min: 1 }).withMessage('Estimated delivery time is required')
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

    const { orderId, rating, review, categories, deliveryTime, issues, wouldRecommend } = req.body;

    // Check if order exists and belongs to the user
    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    if (order.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You can only review your own orders'
      });
    }

    if (order.status !== 'completed') {
      return res.status(400).json({
        success: false,
        message: 'You can only review completed orders'
      });
    }

    if (!order.deliveryPerson) {
      console.log('Order missing delivery person. Order ID:', orderId);
      console.log('Order deliveryPerson field:', order.deliveryPerson);
      return res.status(400).json({
        success: false,
        message: 'This order does not have a delivery person'
      });
    }

    // Check if review already exists
    const existingReview = await DeliveryReview.findOne({ order: orderId });
    if (existingReview) {
      return res.status(400).json({
        success: false,
        message: 'You have already reviewed this delivery'
      });
    }

    // Create review
    const deliveryReview = new DeliveryReview({
      order: orderId,
      deliveryPerson: order.deliveryPerson,
      customer: req.user._id,
      rating,
      review,
      categories: categories || {
        punctuality: 5,
        professionalism: 5,
        communication: 5,
        safety: 5
      },
      deliveryTime,
      issues: issues || [],
      wouldRecommend: wouldRecommend !== undefined ? wouldRecommend : true
    });

    await deliveryReview.save();

    res.status(201).json({
      success: true,
      message: 'Review submitted successfully',
      data: deliveryReview
    });
  } catch (error) {
    console.error('Create review error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error creating review'
    });
  }
});

// @route   GET /api/delivery-reviews/delivery-person/:id
// @desc    Get reviews for a specific delivery person
// @access  Public
router.get('/delivery-person/:id', async (req, res) => {
  try {
    const { page = 1, limit = 10, rating } = req.query;
    
    let query = { deliveryPerson: req.params.id };
    if (rating) {
      query.rating = parseInt(rating);
    }
    
    const reviews = await DeliveryReview.find(query)
      .populate('customer', 'name')
      .populate('order', 'totalPrice createdAt')
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .sort({ createdAt: -1 });

    const total = await DeliveryReview.countDocuments(query);
    const stats = await DeliveryReview.getDeliveryPersonStats(req.params.id);

    res.json({
      success: true,
      data: {
        reviews,
        stats,
        pagination: {
          current: page,
          pages: Math.ceil(total / limit),
          total
        }
      }
    });
  } catch (error) {
    console.error('Get delivery person reviews error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching reviews'
    });
  }
});

// @route   GET /api/delivery-reviews/customer
// @desc    Get customer's delivery reviews
// @access  Private (User only)
router.get('/customer', verifyUser, async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    
    const result = await DeliveryReview.getCustomerReviews(req.user._id, page, limit);

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Get customer reviews error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching reviews'
    });
  }
});

// @route   GET /api/delivery-reviews/order/:orderId
// @desc    Get review for a specific order
// @access  Private (User only)
router.get('/order/:orderId', verifyUser, async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId);
    
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    if (order.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You can only view reviews for your own orders'
      });
    }

    const review = await DeliveryReview.findOne({ order: req.params.orderId })
      .populate('deliveryPerson', 'name email')
      .populate('customer', 'name');

    if (!review) {
      return res.status(404).json({
        success: false,
        message: 'Review not found'
      });
    }

    res.json({
      success: true,
      data: review
    });
  } catch (error) {
    console.error('Get order review error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching review'
    });
  }
});

// @route   PUT /api/delivery-reviews/:id/response
// @desc    Delivery person responds to a review
// @access  Private (DeliveryPerson only)
router.put('/:id/response', [
  body('text').trim().isLength({ min: 1, max: 500 }).withMessage('Response text is required and must be less than 500 characters')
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

    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'No token provided'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const DeliveryPerson = require('../models/DeliveryPerson');
    const deliveryPerson = await DeliveryPerson.findById(decoded.deliveryPersonId || decoded.userId);

    if (!deliveryPerson || !deliveryPerson.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Invalid delivery person token'
      });
    }

    const review = await DeliveryReview.findById(req.params.id);
    
    if (!review) {
      return res.status(404).json({
        success: false,
        message: 'Review not found'
      });
    }

    // Check if delivery person is the one being reviewed
    if (review.deliveryPerson.toString() !== deliveryPerson._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You can only respond to reviews about you'
      });
    }

    review.response = {
      text: req.body.text,
      respondedAt: new Date(),
      respondedBy: deliveryPerson._id
    };

    await review.save();

    res.json({
      success: true,
      message: 'Response added successfully',
      data: review
    });
  } catch (error) {
    console.error('Add response error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error adding response'
    });
  }
});

// @route   GET /api/delivery-reviews/stats/delivery-person/:id
// @desc    Get delivery person review statistics
// @access  Public
router.get('/stats/delivery-person/:id', async (req, res) => {
  try {
    const stats = await DeliveryReview.getDeliveryPersonStats(req.params.id);

    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('Get delivery person stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching stats'
    });
  }
});

// @route   GET /api/delivery-reviews/all
// @desc    Get all delivery reviews for admin
// @access  Private (Admin only)
router.get('/all', async (req, res) => {
  try {
    const authHeader = req.header('Authorization');
    console.log('Auth header:', authHeader);
    
    const token = authHeader?.replace('Bearer ', '');
    console.log('Token extracted:', !!token);
    
    if (!token) {
      console.log('No token provided');
      return res.status(401).json({
        success: false,
        message: 'No token provided'
      });
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      console.log('Decoded token:', decoded);
      
      // Try to find user first
      let user = await User.findById(decoded.userId);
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

      if (!isAdmin) {
        return res.status(403).json({
          success: false,
          message: 'Admin access required'
        });
      }

      console.log('Admin authenticated successfully');
    } catch (jwtError) {
      console.log('JWT verification error:', jwtError.message);
      return res.status(401).json({
        success: false,
        message: 'Invalid token'
      });
    }

    // Get all reviews with populated data
    console.log('Fetching all reviews from DeliveryReview collection...');
    const reviews = await DeliveryReview.find({})
      .populate('customer', 'name email')
      .populate('deliveryPerson', 'name email phone')
      .populate('order', 'totalPrice createdAt')
      .sort({ createdAt: -1 });

    console.log(`Found ${reviews.length} reviews in database`);
    
    // Format reviews for frontend
    const formattedReviews = reviews.map(review => ({
      _id: review._id,
      orderId: review.order?._id || 'unknown-order',
      deliveryPersonId: review.deliveryPerson?._id || 'unknown-delivery-person',
      deliveryPersonName: review.deliveryPerson?.name || 'Unknown Delivery Person',
      rating: review.rating,
      review: review.review || '',
      categories: review.categories || {
        punctuality: 5,
        professionalism: 5,
        communication: 5,
        safety: 5
      },
      deliveryTime: review.deliveryTime || { actual: 30, estimated: 30 },
      issues: review.issues || {},
      wouldRecommend: review.wouldRecommend !== undefined ? review.wouldRecommend : true,
      userName: review.customer?.name || 'Customer',
      createdAt: review.createdAt
    }));

    console.log(`Sending ${formattedReviews.length} formatted reviews to admin`);
    console.log('Sample review data:', formattedReviews[0] || 'No reviews found');
    
    res.json({
      success: true,
      data: formattedReviews,
      count: formattedReviews.length
    });
  } catch (error) {
    console.error('Error fetching all reviews:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching reviews'
    });
  }
});

module.exports = router;
