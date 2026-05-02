const express = require('express');
const jwt = require('jsonwebtoken');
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
    console.error('Token verification error:', error);
    res.status(401).json({
      success: false,
      message: 'Invalid token'
    });
  }
};

// @route   POST /api/delivery-reviews
// @desc    Create a new review for a delivery person
// @access  Private (User only)
router.post('/', verifyUser, async (req, res) => {
  try {
    const { deliveryPersonId, rating, comment } = req.body;
    const reviewer = req.user;

    if (!deliveryPersonId || !rating || rating < 1 || rating > 5) {
      return res.status(400).json({
        success: false,
        message: 'Invalid review data. Rating must be between 1 and 5.'
      });
    }

    // Find the delivery person to review
    const deliveryPerson = await User.findById(deliveryPersonId);
    
    if (!deliveryPerson) {
      return res.status(404).json({
        success: false,
        message: 'Delivery person not found'
      });
    }

    // Create new review
    const newReview = {
      deliveryPerson: deliveryPersonId,
      reviewer: reviewer._id,
      rating: rating,
      comment: comment || '',
      createdAt: new Date()
    };

    // Add review to delivery person's reviews array
    deliveryPerson.deliveryProfile.reviews.push(newReview);

    // Update delivery person's average rating
    const reviews = deliveryPerson.deliveryProfile.reviews;
    if (reviews.length > 0) {
      const totalRating = reviews.reduce((sum, review) => sum + review.rating, 0);
      const averageRating = totalRating / reviews.length;
      deliveryPerson.deliveryProfile.rating = Math.round(averageRating * 10) / 10;
    }

    await deliveryPerson.save();

    res.json({
      success: true,
      message: 'Review submitted successfully',
      data: {
        review: newReview,
        deliveryPerson: {
          name: `${deliveryPerson.firstName} ${deliveryPerson.lastName}`,
          rating: deliveryPerson.deliveryProfile.rating,
          totalReviews: reviews.length
        }
      }
    });
  } catch (error) {
    console.error('Error creating review:', error);
    res.status(500).json({
      success: false,
      message: 'Server error creating review'
    });
  }
});

// @route   GET /api/delivery-reviews/person/:id
// @desc    Get reviews for a specific delivery person
// @access  Private (User only)
router.get('/person/:id', verifyUser, async (req, res) => {
  try {
    const { id } = req.params;
    const deliveryPerson = await User.findById(id);

    if (!deliveryPerson) {
      return res.status(404).json({
        success: false,
        message: 'Delivery person not found'
      });
    }

    if (!deliveryPerson.deliveryProfile) {
      return res.status(404).json({
        success: false,
        message: 'Delivery person profile not found'
      });
    }

    res.json({
      success: true,
      data: {
        deliveryPerson: {
          _id: deliveryPerson._id,
          firstName: deliveryPerson.firstName,
          lastName: deliveryPerson.lastName,
          email: deliveryPerson.email,
          phone: deliveryPerson.phone,
          deliveryProfile: deliveryPerson.deliveryProfile
        },
        reviews: deliveryPerson.deliveryProfile?.reviews || []
      }
    }
  } catch (error) {
    console.error('Error fetching delivery person reviews:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching reviews'
    });
  }
});

// @route   GET /api/delivery-reviews/available
// @desc    Get all delivery persons available for review
// @access  Private (User only)
router.get('/available', verifyUser, async (req, res) => {
  try {
    // Find all delivery persons with approved status
    const availableDeliveryPersons = await User.find({
      isActive: true,
      isDeliveryPerson: true,
      'deliveryProfile.status': 'approved'
    })
    .select('firstName lastName email phone deliveryProfile')
    .lean();

    const deliveryPersonsWithReviews = availableDeliveryPersons.map(person => ({
      ...person.toObject(),
      reviews: person.deliveryProfile?.reviews || []
    }));

    res.json({
      success: true,
      data: deliveryPersonsWithReviews
    });
  } catch (error) {
    console.error('Error fetching available delivery persons:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching delivery persons'
    });
  }
});

// @route   GET /api/delivery-reviews/all
// @desc    Get all delivery reviews for admin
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

    const jwt = require('jsonwebtoken');
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.userId);

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token or user not found'
      });
    }

    // Check if user is admin
    if (!user.isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Admin access required'
      });
    }

    // Find all delivery persons with their reviews
    const deliveryPersons = await User.find({
      isDeliveryPerson: true,
      'deliveryProfile.reviews': { $exists: true, $not: { $size: 0 } }
    })
    .select('firstName lastName email phone deliveryProfile')
    .lean();

    // Collect all reviews from all delivery persons
    const allReviews = [];
    
    deliveryPersons.forEach(person => {
      if (person.deliveryProfile && person.deliveryProfile.reviews) {
        person.deliveryProfile.reviews.forEach(review => {
          allReviews.push({
            _id: review._id || `${person._id}-${review.createdAt}`,
            orderId: review.orderId || 'unknown-order',
            deliveryPersonId: person._id,
            deliveryPersonName: `${person.firstName} ${person.lastName}`,
            rating: review.rating || 5,
            review: review.comment || review.review || '',
            categories: review.categories || {
              punctuality: 5,
              professionalism: 5,
              communication: 5,
              foodHandling: 5
            },
            issues: review.issues || {},
            wouldRecommend: review.wouldRecommend !== undefined ? review.wouldRecommend : true,
            userName: review.userName || 'Customer',
            createdAt: review.createdAt || new Date()
          });
        });
      }
    });

    // Sort by most recent first
    allReviews.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json({
      success: true,
      data: allReviews,
      count: allReviews.length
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
