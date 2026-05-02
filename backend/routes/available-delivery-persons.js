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

// @route   GET /api/delivery-persons/available
// @desc    Get available delivery persons
// @access  Private (User only)
router.get('/available', verifyUser, async (req, res) => {
  try {
    // Find all users who are delivery persons and are available
    const availableDeliveryPersons = await User.find({
      isActive: true,
      isDeliveryPerson: true,
      'deliveryProfile.isAvailable': true
    })
    .select('firstName lastName email phone deliveryProfile')
    .lean();

    // Transform the data to match the expected format
    const transformedDeliveryPersons = availableDeliveryPersons.map(person => ({
      _id: person._id,
      firstName: person.firstName,
      lastName: person.lastName,
      email: person.email,
      phone: person.phone,
      deliveryProfile: person.deliveryProfile,
      // Calculate distance from user if needed (mock for now)
      distance: Math.floor(Math.random() * 10) + 1, // Random distance 1-10 km
      // Calculate estimated delivery time
      estimatedTime: Math.floor(Math.random() * 30) + 15 // 15-45 minutes
    }));

    // Sort by rating and availability
    transformedDeliveryPersons.sort((a, b) => {
      if (b.deliveryProfile.rating !== a.deliveryProfile.rating) {
        return b.deliveryProfile.rating - a.deliveryProfile.rating;
      }
      return a.distance - b.distance;
    });

    res.json({
      success: true,
      data: transformedDeliveryPersons,
      message: `Found ${transformedDeliveryPersons.length} available delivery persons`
    });
  } catch (error) {
    console.error('Error fetching available delivery persons:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching available delivery persons'
    });
  }
});

// @route   GET /api/delivery-persons/nearby
// @desc    Get nearby delivery persons based on location
// @access  Private (User only)
router.get('/nearby', verifyUser, async (req, res) => {
  try {
    const { latitude, longitude, maxDistance = 10 } = req.query;
    
    if (!latitude || !longitude) {
      return res.status(400).json({
        success: false,
        message: 'Latitude and longitude are required'
      });
    }

    // Find available delivery persons within specified distance
    const nearbyDeliveryPersons = await User.find({
      isActive: true,
      isDeliveryPerson: true,
      'deliveryProfile.isAvailable': true
    })
    .select('firstName lastName email phone deliveryProfile')
    .lean();

    // Calculate distance and filter (mock calculation for now)
    const nearbyPersons = nearbyDeliveryPersons
      .map(person => {
        const distance = Math.sqrt(
          Math.pow((parseFloat(latitude) - (person.deliveryProfile?.currentLocation?.latitude || 0)), 2) +
          Math.pow((parseFloat(longitude) - (person.deliveryProfile?.currentLocation?.longitude || 0)), 2)
        ) * 111; // Rough conversion to km
        
        return {
          ...person,
          distance: Math.round(distance * 10) / 10,
          estimatedTime: Math.round(distance * 3) + 10 // Rough time calculation
        };
      })
      .filter(person => person.distance <= parseFloat(maxDistance))
      .sort((a, b) => a.distance - b.distance);

    res.json({
      success: true,
      data: nearbyPersons,
      message: `Found ${nearbyPersons.length} nearby delivery persons`
    });
  } catch (error) {
    console.error('Error fetching nearby delivery persons:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching nearby delivery persons'
    });
  }
});

module.exports = router;
