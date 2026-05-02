# Food Ordering Mobile Application

A comprehensive full-stack food ordering mobile application built with React Native (frontend) and Node.js + Express.js + MongoDB (backend).

## 🚀 Features

### User Features
- **Authentication**: Secure login and registration system
- **Restaurant Browsing**: Browse restaurants by cuisine, search, and filter
- **Menu Management**: View detailed food items with prices and descriptions
- **Cart Management**: Add/remove items, update quantities
- **Order Placement**: Place orders with delivery or pickup options
- **Payment Integration**: Multiple payment methods (Card, PayPal, Apple Pay, Google Pay, Cash)
- **Order Tracking**: Real-time order status updates
- **Reviews & Ratings**: Rate restaurants and write reviews
- **Table Reservations**: Book tables at restaurants
- **Profile Management**: Manage personal information and preferences

### Admin Features
- **Admin Dashboard**: Comprehensive statistics and overview
- **Restaurant Management**: Add, edit, delete restaurants
- **Food Management**: Manage menu items, prices, and availability
- **Category Management**: Organize food categories
- **Order Management**: View and manage all orders
- **User Management**: Manage user accounts and permissions
- **Review Management**: Moderate reviews and respond to feedback
- **Reservation Management**: Manage table reservations

## 🛠 Tech Stack

### Frontend
- **React Native**: Cross-platform mobile development
- **Expo**: Development platform and build services
- **React Navigation**: Navigation and routing
- **Context API**: State management
- **Axios**: HTTP client for API calls
- **React Native Paper**: UI components
- **Expo Image Picker**: Image handling
- **Expo Secure Store**: Secure storage for tokens

### Backend
- **Node.js**: Runtime environment
- **Express.js**: Web framework
- **MongoDB**: NoSQL database
- **Mongoose**: MongoDB object modeling
- **JWT**: Authentication tokens
- **bcryptjs**: Password hashing
- **express-validator**: Input validation
- **multer**: File upload handling
- **helmet**: Security middleware
- **express-rate-limit**: Rate limiting

## 📱 Project Structure

```
food-ordering-app/
├── src/
│   ├── context/           # React Context for state management
│   ├── navigation/        # Navigation configuration
│   ├── screens/          # App screens
│   │   ├── auth/         # Authentication screens
│   │   ├── user/         # User-facing screens
│   │   └── admin/        # Admin screens
│   └── App.js            # Main app component
├── backend/
│   ├── models/           # MongoDB models
│   ├── routes/           # API routes
│   ├── server.js         # Server entry point
│   ├── package.json      # Backend dependencies
│   └── .env              # Environment variables
├── package.json          # Frontend dependencies
└── README.md            # This file
```

## 🚀 Getting Started

### Prerequisites
- Node.js (v16 or higher)
- npm or yarn
- MongoDB (local or cloud instance)
- Expo CLI
- React Native development environment

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd food-ordering-app
   ```

2. **Install frontend dependencies**
   ```bash
   npm install
   # or
   yarn install
   ```

3. **Install backend dependencies**
   ```bash
   cd backend
   npm install
   # or
   yarn install
   ```

4. **Set up environment variables**
   ```bash
   cd backend
   cp .env.example .env
   # Edit .env with your configuration
   ```

5. **Start MongoDB**
   ```bash
   # For local MongoDB
   mongod
   
   # Or use MongoDB Atlas (cloud)
   # Update MONGODB_URI in .env
   ```

6. **Start the backend server**
   ```bash
   cd backend
   npm run dev
   # Server runs on http://localhost:5000
   ```

7. **Start the frontend**
   ```bash
   # In the root directory
   npm start
   # or
   expo start
   ```

### Environment Variables

Create a `.env` file in the backend directory:

```env
# Server Configuration
PORT=5000
NODE_ENV=development

# Database Configuration
MONGODB_URI=mongodb://localhost:27017/food-ordering-app

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_EXPIRE=7d

# Admin Credentials
ADMIN_EMAIL=admin@foodapp.com
ADMIN_PASSWORD=admin123

# CORS Configuration
FRONTEND_URL=http://localhost:19006

# File Upload Configuration
MAX_FILE_SIZE=5242880
UPLOAD_PATH=uploads/

# Rate Limiting
RATE_LIMIT_WINDOW=15
RATE_LIMIT_MAX=100
```

## 📱 Usage

### For Users
1. **Register/Login**: Create an account or login with existing credentials
2. **Browse Restaurants**: Explore available restaurants and their menus
3. **Add to Cart**: Select food items and add them to your cart
4. **Place Order**: Choose delivery/pickup and complete payment
5. **Track Orders**: Monitor your order status in real-time
6. **Leave Reviews**: Rate restaurants and share your experience
7. **Make Reservations**: Book tables for dining in

### For Admins
1. **Admin Login**: Use admin credentials to access the admin panel
2. **Dashboard**: View statistics and recent activity
3. **Manage Restaurants**: Add, edit, or remove restaurant listings
4. **Manage Food Items**: Update menus, prices, and availability
5. **Process Orders**: View and manage customer orders
6. **Manage Users**: Monitor user accounts and activity
7. **Handle Reviews**: Moderate and respond to customer feedback

## 🔧 API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - User login
- `GET /api/auth/verify` - Verify user token
- `PUT /api/auth/profile` - Update user profile

### Admin Authentication
- `POST /api/admin/login` - Admin login
- `GET /api/admin/verify` - Verify admin token
- `GET /api/admin/stats` - Get dashboard statistics

### Restaurants
- `GET /api/restaurants` - Get all restaurants
- `GET /api/restaurants/:id` - Get restaurant by ID
- `POST /api/restaurants` - Create restaurant (Admin)
- `PUT /api/restaurants/:id` - Update restaurant (Admin)
- `DELETE /api/restaurants/:id` - Delete restaurant (Admin)

### Food Items
- `GET /api/food` - Get all food items
- `GET /api/food/restaurant/:restaurantId` - Get food by restaurant
- `GET /api/food/:id` - Get food item by ID
- `POST /api/food` - Create food item (Admin)
- `PUT /api/food/:id` - Update food item (Admin)
- `DELETE /api/food/:id` - Delete food item (Admin)

### Categories
- `GET /api/categories` - Get all categories
- `GET /api/categories/:id` - Get category by ID
- `POST /api/categories` - Create category (Admin)
- `PUT /api/categories/:id` - Update category (Admin)
- `DELETE /api/categories/:id` - Delete category (Admin)

### Orders
- `GET /api/orders` - Get orders (User/Admin)
- `GET /api/orders/:id` - Get order by ID
- `POST /api/orders` - Create order (User)
- `PUT /api/orders/:id/status` - Update order status (Admin)

### Reviews
- `GET /api/reviews` - Get reviews (Admin)
- `GET /api/reviews/restaurant/:restaurantId` - Get restaurant reviews
- `POST /api/reviews` - Create review (User)
- `PUT /api/reviews/:id` - Update review (User)
- `DELETE /api/reviews/:id` - Delete review (User)

### Reservations
- `GET /api/reservations` - Get reservations (User/Admin)
- `GET /api/reservations/available-slots` - Get available time slots
- `POST /api/reservations` - Create reservation (User)
- `PUT /api/reservations/:id/status` - Update reservation status (Admin)

### Users (Admin only)
- `GET /api/users` - Get all users
- `GET /api/users/:id` - Get user by ID
- `PUT /api/users/:id/status` - Update user status
- `DELETE /api/users/:id` - Delete user

## 🚀 Deployment

### Backend Deployment (Render/Railway/DigitalOcean)

1. **Prepare for deployment**
   ```bash
   # Set production environment variables
   NODE_ENV=production
   MONGODB_URI=your-production-mongodb-uri
   JWT_SECRET=your-production-jwt-secret
   ```

2. **Deploy to Render**
   - Connect your GitHub repository
   - Set up environment variables
   - Configure build command: `npm install`
   - Configure start command: `npm start`

3. **Deploy to Railway**
   ```bash
   # Install Railway CLI
   npm install -g @railway/cli
   
   # Login and deploy
   railway login
   railway init
   railway up
   ```

### Frontend Deployment (Expo)

1. **Build for production**
   ```bash
   expo build:android
   expo build:ios
   ```

2. **Publish to Expo**
   ```bash
   expo publish
   ```

3. **App Store/Google Play**
   - Follow Expo's deployment guides
   - Configure app icons and splash screens
   - Prepare app store listings

## 🧪 Testing

### Backend Testing
```bash
cd backend
npm test
```

### Frontend Testing
```bash
npm test
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 📞 Support

For support, please contact:
- Email: support@foodorderingapp.com
- GitHub Issues: [Create an issue](https://github.com/your-username/food-ordering-app/issues)

## 🙏 Acknowledgments

- React Native team for the amazing framework
- Expo for the development platform
- MongoDB for the database solution
- All contributors and users of this application

---

**Built with ❤️ for the food ordering community**
