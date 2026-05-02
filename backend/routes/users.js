const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const Order = require('../models/Order');
const router = express.Router();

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
    const adminUser = await Admin.findById(decoded.userId);

    if (!adminUser || !adminUser.isActive || !adminUser.hasPermission('users')) {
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

// @route   GET /api/users
// @desc    Get all users (admin only)
// @access  Private (Admin only)
router.get('/', verifyAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, search, isActive } = req.query;
    
    let query = {};
    
    if (search) {
      query.$or = [
        { name: new RegExp(search, 'i') },
        { email: new RegExp(search, 'i') }
      ];
    }
    
    if (isActive !== undefined) {
      query.isActive = isActive === 'true';
    }

    const users = await User.find(query)
      .select('-password')
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .sort({ createdAt: -1 });

    // Add order statistics for each user
    const usersWithStats = await Promise.all(
      users.map(async (user) => {
        const orderStats = await Order.aggregate([
          { $match: { user: user._id, status: 'completed' } },
          {
            $group: {
              _id: null,
              totalOrders: { $sum: 1 },
              totalSpent: { $sum: '$totalPrice' },
              averageOrder: { $avg: '$totalPrice' }
            }
          }
        ]);

        const stats = orderStats.length > 0 ? orderStats[0] : { totalOrders: 0, totalSpent: 0, averageOrder: 0 };

        return {
          ...user.toObject(),
          orderCount: stats.totalOrders,
          totalSpent: stats.totalSpent,
          averageOrder: stats.averageOrder
        };
      })
    );

    const total = await User.countDocuments(query);

    res.json({
      success: true,
      data: {
        users: usersWithStats,
        pagination: {
          current: page,
          pages: Math.ceil(total / limit),
          total
        }
      }
    });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching users'
    });
  }
});

// @route   GET /api/users/:id
// @desc    Get user by ID (admin only)
// @access  Private (Admin only)
router.get('/:id', verifyAdmin, async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Get detailed order statistics
    const orderStats = await Order.aggregate([
      { $match: { user: user._id } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalAmount: { $sum: '$totalPrice' }
        }
      }
    ]);

    const completedOrders = await Order.find({ user: user._id, status: 'completed' })
      .populate('restaurant', 'name')
      .populate('items.food', 'name')
      .sort({ createdAt: -1 })
      .limit(5);

    res.json({
      success: true,
      data: {
        user,
        orderStats,
        recentOrders: completedOrders
      }
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching user'
    });
  }
});

// @route   PUT /api/users/:id/status
// @desc    Update user active status (admin only)
// @access  Private (Admin only)
router.put('/:id/status', verifyAdmin, [
  body('isActive').isBoolean().withMessage('isActive must be a boolean')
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

    const { isActive } = req.body;

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isActive },
      { new: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      message: `User ${isActive ? 'activated' : 'deactivated'} successfully`,
      data: user
    });
  } catch (error) {
    console.error('Update user status error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating user status'
    });
  }
});

// @route   DELETE /api/users/:id
// @desc    Delete user (admin only)
// @access  Private (Admin only)
router.delete('/:id', verifyAdmin, async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Also delete user's orders, reviews, and reservations
    await Promise.all([
      Order.deleteMany({ user: req.params.id }),
      require('../models/Review').deleteMany({ user: req.params.id }),
      require('../models/Reservation').deleteMany({ user: req.params.id })
    ]);

    res.json({
      success: true,
      message: 'User and associated data deleted successfully'
    });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error deleting user'
    });
  }
});

// @route   GET /api/users/profile
// @desc    Get user profile (private)
// @access  Private (User only)
router.get('/profile', async (req, res) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'No token provided'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.userId).select('-password');

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token or user not found'
      });
    }

    res.json({
      success: true,
      data: user
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching profile'
    });
  }
});

// @route   GET /api/users/delivery-stats
// @desc    Get delivery person statistics
// @access  Private (Delivery person only)
router.get('/delivery-stats', async (req, res) => {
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

    if (!user || !user.isActive || !user.isDeliveryPerson) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized access'
      });
    }

    // Return mock data for now
    const stats = {
      totalDeliveries: user.deliveryProfile?.totalDeliveries || 0,
      activeDeliveries: user.deliveryProfile?.activeDeliveries || 0,
      rating: user.deliveryProfile?.rating || 5,
      earnings: {
        total: user.deliveryProfile?.earnings?.total || 0,
        thisWeek: user.deliveryProfile?.earnings?.thisWeek || 0,
        thisMonth: user.deliveryProfile?.earnings?.thisMonth || 0
      }
    };

    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('Get delivery stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching delivery stats'
    });
  }
});

// @route   GET /api/users/active-deliveries
// @desc    Get active deliveries for delivery person
// @access  Private (Delivery person only)
router.get('/active-deliveries', async (req, res) => {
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

    if (!user || !user.isActive || !user.isDeliveryPerson) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized access'
      });
    }

    // Return empty array for now (would fetch from orders in real implementation)
    res.json({
      success: true,
      data: []
    });
  } catch (error) {
    console.error('Get active deliveries error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching active deliveries'
    });
  }
});

// @route   PUT /api/users/availability
// @desc    Update availability status
// @access  Private (Delivery person only)
router.put('/availability', async (req, res) => {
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

    if (!user || !user.isActive || !user.isDeliveryPerson) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized access'
      });
    }

    const { isAvailable } = req.body;
    
    if (typeof isAvailable !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'isAvailable must be a boolean'
      });
    }

    await user.setAvailability(isAvailable);

    res.json({
      success: true,
      message: 'Availability updated successfully',
      data: { isAvailable }
    });
  } catch (error) {
    console.error('Update availability error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating availability'
    });
  }
});

// @route   PUT /api/users/location
// @desc    Update delivery person location
// @access  Private (Delivery person only)
router.put('/location', async (req, res) => {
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

    if (!user || !user.isActive || !user.isDeliveryPerson) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized access'
      });
    }

    const { latitude, longitude } = req.body;
    
    if (typeof latitude !== 'number' || typeof longitude !== 'number') {
      return res.status(400).json({
        success: false,
        message: 'Valid latitude and longitude are required'
      });
    }

    await user.updateLocation(latitude, longitude);

    res.json({
      success: true,
      message: 'Location updated successfully'
    });
  } catch (error) {
    console.error('Update location error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating location'
    });
  }
});

// @route   POST /api/users/complete-delivery/:orderId
// @desc    Complete a delivery
// @access  Private (Delivery person only)
router.post('/complete-delivery/:orderId', async (req, res) => {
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

    if (!user || !user.isActive || !user.isDeliveryPerson) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized access'
      });
    }

    // This would typically update order status and calculate earnings
    // For now, just return success
    res.json({
      success: true,
      message: 'Delivery completed successfully'
    });
  } catch (error) {
    console.error('Complete delivery error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error completing delivery'
    });
  }
});

// @route   POST /api/users/become-delivery-person
// @desc    Register user as delivery person
// @access  Private (User only)
router.post('/become-delivery-person', async (req, res) => {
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

    // Update user to become delivery person
    user.isDeliveryPerson = true;
    user.deliveryProfile = {
      vehicleType: 'motorcycle',
      vehicleNumber: '',
      licenseNumber: '',
      isAvailable: true,
      rating: 5,
      totalDeliveries: 0,
      activeDeliveries: 0,
      maxDeliveries: 3,
      earnings: {
        total: 0,
        thisWeek: 0,
        thisMonth: 0
      }
    };
    
    await user.save();

    res.json({
      success: true,
      message: 'You are now registered as a delivery person',
      data: user
    });
  } catch (error) {
    console.error('Become delivery person error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error registering as delivery person'
    });
  }
});

// @route   GET /api/users/stats/overview
// @desc    Get user statistics overview (admin only)
// @access  Private (Admin only)
router.get('/stats/overview', verifyAdmin, async (req, res) => {
  try {
    const [
      totalUsers,
      activeUsers,
      newUsersThisMonth,
      topSpendingUsers
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isActive: true }),
      User.countDocuments({
        createdAt: {
          $gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1)
        }
      }),
      User.find({ isActive: true })
        .sort({ totalSpent: -1 })
        .limit(10)
        .select('name email totalSpent orderCount')
    ]);

    res.json({
      success: true,
      data: {
        totalUsers,
        activeUsers,
        inactiveUsers: totalUsers - activeUsers,
        newUsersThisMonth,
        topSpendingUsers
      }
    });
  } catch (error) {
    console.error('Get user stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching user statistics'
    });
  }
});

module.exports = router;
