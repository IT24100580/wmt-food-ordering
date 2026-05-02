import React, { useContext } from 'react';
import { TouchableOpacity } from 'react-native';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { AuthContext } from '../context/AuthContext';

// Auth Screens
import LoginScreen from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';
import AdminLoginScreen from '../screens/auth/AdminLoginScreen';

// User Screens
import HomeScreen from '../screens/user/HomeScreen';
import RestaurantScreen from '../screens/user/RestaurantScreen';
import CartScreen from '../screens/user/CartScreen';
import OrderScreen from '../screens/user/OrderScreen';
import ProfileScreen from '../screens/user/ProfileScreen';
import ReviewScreen from '../screens/user/ReviewScreen';
import ReservationScreen from '../screens/user/ReservationScreen';

// Admin Screens
import AdminDashboard from '../screens/admin/AdminDashboard';
import RestaurantManagement from '../screens/admin/RestaurantManagement';
import FoodManagement from '../screens/admin/FoodManagement';
import OrderManagement from '../screens/admin/OrderManagement';
import UserManagement from '../screens/admin/UserManagement';
import CategoryManagement from '../screens/admin/CategoryManagement';

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

const UserTabNavigator = () => (
  <Tab.Navigator
    screenOptions={({ route, navigation }) => ({
      tabBarIcon: ({ focused, color, size }) => {
        let iconName;
        if (route.name === 'Home') iconName = focused ? 'home' : 'home-outline';
        else if (route.name === 'Cart') iconName = focused ? 'cart' : 'cart-outline';
        else if (route.name === 'Orders') iconName = focused ? 'receipt' : 'receipt-outline';
        else if (route.name === 'Profile') iconName = focused ? 'person' : 'person-outline';
        return <Ionicons name={iconName} size={size} color={color} />;
      },
      tabBarActiveTintColor: '#e91e63',
      tabBarInactiveTintColor: 'gray',
      headerShown: false,
      tabBarButton: (props) => {
        const { onPress, children, style } = props;
        return (
          <TouchableOpacity
            onPress={onPress}
            style={[style, { flex: 1 }]}
            activeOpacity={0.7}
          >
            {children}
          </TouchableOpacity>
        );
      },
    })}
  >
    <Tab.Screen 
      name="Home" 
      component={HomeScreen}
      options={{
        tabBarLabel: 'Home',
      }}
    />
    <Tab.Screen 
      name="Cart" 
      component={CartScreen}
      options={{
        tabBarLabel: 'Cart',
      }}
    />
    <Tab.Screen 
      name="Orders" 
      component={OrderScreen}
      options={{
        tabBarLabel: 'Orders',
      }}
    />
    <Tab.Screen 
      name="Profile" 
      component={ProfileScreen}
      options={{
        tabBarLabel: 'Profile',
      }}
    />
  </Tab.Navigator>
);

const AdminTabNavigator = () => (
  <Tab.Navigator
    screenOptions={({ route }) => ({
      tabBarIcon: ({ focused, color, size }) => {
        let iconName;
        if (route.name === 'Dashboard') iconName = focused ? 'grid' : 'grid-outline';
        else if (route.name === 'Restaurants') iconName = focused ? 'restaurant' : 'restaurant-outline';
        else if (route.name === 'Food') iconName = focused ? 'fast-food' : 'fast-food-outline';
        else if (route.name === 'Orders') iconName = focused ? 'receipt' : 'receipt-outline';
        else if (route.name === 'Users') iconName = focused ? 'people' : 'people-outline';
        return <Ionicons name={iconName} size={size} color={color} />;
      },
      tabBarActiveTintColor: '#e91e63',
      tabBarInactiveTintColor: 'gray',
      headerShown: false,
    })}
  >
    <Tab.Screen name="Dashboard" component={AdminDashboard} />
    <Tab.Screen name="Restaurants" component={RestaurantManagement} />
    <Tab.Screen name="Food" component={FoodManagement} />
    <Tab.Screen name="Orders" component={OrderManagement} />
    <Tab.Screen name="Users" component={UserManagement} />
  </Tab.Navigator>
);

const AppNavigator = () => {
  const { user, isAdmin } = useContext(AuthContext);

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {!user ? (
        <>
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="Register" component={RegisterScreen} />
          <Stack.Screen name="AdminLogin" component={AdminLoginScreen} />
        </>
      ) : isAdmin ? (
        <>
          <Stack.Screen name="AdminTabs" component={AdminTabNavigator} />
          <Stack.Screen name="CategoryManagement" component={CategoryManagement} />
        </>
      ) : (
        <>
          <Stack.Screen name="UserTabs" component={UserTabNavigator} />
          <Stack.Screen name="Restaurant" component={RestaurantScreen} />
          <Stack.Screen name="Review" component={ReviewScreen} />
          <Stack.Screen name="Reservation" component={ReservationScreen} />
        </>
      )}
    </Stack.Navigator>
  );
};

export default AppNavigator;
