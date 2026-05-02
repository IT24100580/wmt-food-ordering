const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

// Import routes
const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');
const restaurantRoutes = require('./routes/restaurants');
const foodRoutes = require('./routes/food');
const categoryRoutes = require('./routes/categories');
const orderRoutes = require('./routes/orders');
const deliveryPersonRoutes = require('./routes/deliveryPersons');
const tableReservationRoutes = require('./routes/tableReservations');
const reviewRoutes = require('./routes/reviews');
const reservationRoutes = require('./routes/reservations');
const userRoutes = require('./routes/users');
const deliveryReviewRoutes = require('./routes/deliveryReviews');
const restaurantReviewRoutes = require('./routes/restaurantReviews');
const availabilityRoutes = require('./routes/availability');
const earningsRoutes = require('./routes/earnings');
const notificationRoutes = require('./routes/notifications');

// Initialize Express app
const app = express();

// Middleware
app.use(helmet());
app.use(cors({
  origin: [
    process.env.FRONTEND_URL || 'http://localhost:19006',
    process.env.FRONTEND_IP || 'http://192.168.250.242:19006',
    'http://192.168.250.242:5000',
    'http://localhost:5000',
    // Allow all origins during development
    ...(process.env.NODE_ENV === 'development' ? ['*'] : [])
  ],
  credentials: true
}));
app.use(morgan('combined'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW) * 60 * 1000, // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX), // limit each IP to 100 requests per windowMs
  message: {
    error: 'Too many requests from this IP, please try again later.'
  }
});
app.use('/api/', limiter);

// Static files for uploads
app.use('/uploads', express.static('uploads'));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/restaurants', restaurantRoutes);
app.use('/api/food', foodRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/delivery-persons', deliveryPersonRoutes);
app.use('/api/table-reservations/available-tables', tableReservationRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/reservations', reservationRoutes);
app.use('/api/users', userRoutes);
app.use('/api/delivery-reviews', deliveryReviewRoutes);
app.use('/api/restaurant-reviews', restaurantReviewRoutes);
app.use('/api/availability', availabilityRoutes);
app.use('/api/earnings', earningsRoutes);
app.use('/api/notifications', notificationRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found'
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

// Database connection
mongoose.connect(process.env.MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => {
  console.log('Connected to MongoDB');
  
  // Create default admin if not exists
  const Admin = require('./models/Admin');
  Admin.findOne({ email: process.env.ADMIN_EMAIL })
    .then(admin => {
      if (!admin) {
        const newAdmin = new Admin({
          name: 'System Administrator',
          email: process.env.ADMIN_EMAIL,
          password: process.env.ADMIN_PASSWORD // Let the pre-save hook handle hashing
        });
        newAdmin.save()
          .then(() => console.log('Default admin created'))
          .catch(err => console.error('Error creating default admin:', err));
      }
    })
    .catch(err => console.error('Error checking for admin:', err));
})
.catch(err => {
  console.error('MongoDB connection error:', err);
  process.exit(1);
});

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV}`);
});

module.exports = app;
