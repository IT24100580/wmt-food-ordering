import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

const AdminDashboard = ({ navigation }) => {
  const [stats, setStats] = useState({
    totalOrders: 0,
    totalRevenue: 0,
    totalUsers: 0,
    totalRestaurants: 0,
    pendingOrders: 0,
    activeDeliveries: 0,
  });
  const [loading, setLoading] = useState(true);
  const [recentOrders, setRecentOrders] = useState([]);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const [statsResponse, ordersResponse] = await Promise.all([
        fetch('http://localhost:5000/api/admin/stats'),
        fetch('http://localhost:5000/api/admin/recent-orders'),
      ]);
      
      const statsData = await statsResponse.json();
      const ordersData = await ordersResponse.json();
      
      setStats(statsData);
      setRecentOrders(ordersData);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const StatCard = ({ icon, title, value, color, onPress }) => (
    <TouchableOpacity style={styles.statCard} onPress={onPress}>
      <View style={[styles.iconContainer, { backgroundColor: color }]}>
        <Ionicons name={icon} size={24} color="#fff" />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statTitle}>{title}</Text>
    </TouchableOpacity>
  );

  const OrderItem = ({ order }) => (
    <View style={styles.orderItem}>
      <View style={styles.orderHeader}>
        <Text style={styles.orderId}>#{order._id.slice(-8)}</Text>
        <Text style={[styles.orderStatus, getStatusStyle(order.status)]}>
          {order.status}
        </Text>
      </View>
      <Text style={styles.orderCustomer}>{order.user?.name || 'Customer'}</Text>
      <Text style={styles.orderRestaurant}>{order.restaurant?.name || 'Restaurant'}</Text>
      <Text style={styles.orderAmount}>${order.totalPrice.toFixed(2)}</Text>
    </View>
  );

  const getStatusStyle = (status) => {
    switch (status) {
      case 'pending': return styles.statusPending;
      case 'confirmed': return styles.statusConfirmed;
      case 'preparing': return styles.statusPreparing;
      case 'ready': return styles.statusReady;
      case 'delivering': return styles.statusDelivering;
      case 'completed': return styles.statusCompleted;
      default: return styles.statusDefault;
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#e91e63" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Admin Dashboard</Text>
        <TouchableOpacity onPress={fetchDashboardData}>
          <Ionicons name="refresh" size={24} color="#e91e63" />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content}>
        <View style={styles.statsGrid}>
          <StatCard
            icon="receipt"
            title="Total Orders"
            value={stats.totalOrders}
            color="#2196f3"
            onPress={() => navigation.navigate('Orders')}
          />
          <StatCard
            icon="card"
            title="Revenue"
            value={`$${stats.totalRevenue.toFixed(0)}`}
            color="#4caf50"
          />
          <StatCard
            icon="people"
            title="Users"
            value={stats.totalUsers}
            color="#ff9800"
            onPress={() => navigation.navigate('Users')}
          />
          <StatCard
            icon="restaurant"
            title="Restaurants"
            value={stats.totalRestaurants}
            color="#9c27b0"
            onPress={() => navigation.navigate('Restaurants')}
          />
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Quick Actions</Text>
          </View>
          <View style={styles.actionGrid}>
            <TouchableOpacity
              style={styles.actionCard}
              onPress={() => navigation.navigate('Orders')}
            >
              <Ionicons name="list" size={24} color="#e91e63" />
              <Text style={styles.actionTitle}>Manage Orders</Text>
              <Text style={styles.actionSubtitle}>{stats.pendingOrders} pending</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionCard}
              onPress={() => navigation.navigate('Restaurants')}
            >
              <Ionicons name="restaurant" size={24} color="#e91e63" />
              <Text style={styles.actionTitle}>Restaurants</Text>
              <Text style={styles.actionSubtitle}>Manage listings</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionCard}
              onPress={() => navigation.navigate('Food')}
            >
              <Ionicons name="fast-food" size={24} color="#e91e63" />
              <Text style={styles.actionTitle}>Food Items</Text>
              <Text style={styles.actionSubtitle}>Menu management</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionCard}
              onPress={() => navigation.navigate('CategoryManagement')}
            >
              <Ionicons name="grid" size={24} color="#e91e63" />
              <Text style={styles.actionTitle}>Categories</Text>
              <Text style={styles.actionSubtitle}>Organize menu</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Orders</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Orders')}>
              <Text style={styles.viewAllText}>View All</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.ordersList}>
            {recentOrders.slice(0, 5).map(OrderItem)}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: '#fff',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  statCard: {
    width: '48%',
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  iconContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  statTitle: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  section: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  viewAllText: {
    fontSize: 14,
    color: '#e91e63',
  },
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  actionCard: {
    width: '48%',
    backgroundColor: '#f9f9f9',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 10,
  },
  actionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginTop: 10,
    marginBottom: 5,
  },
  actionSubtitle: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  ordersList: {
    marginTop: 10,
  },
  orderItem: {
    backgroundColor: '#f9f9f9',
    padding: 15,
    borderRadius: 8,
    marginBottom: 10,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  orderId: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#333',
  },
  orderStatus: {
    fontSize: 12,
    fontWeight: '500',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  statusPending: { backgroundColor: '#fff3e0', color: '#ff9800' },
  statusConfirmed: { backgroundColor: '#e3f2fd', color: '#2196f3' },
  statusPreparing: { backgroundColor: '#f3e5f5', color: '#9c27b0' },
  statusReady: { backgroundColor: '#e8f5e8', color: '#4caf50' },
  statusDelivering: { backgroundColor: '#e0f7fa', color: '#00bcd4' },
  statusCompleted: { backgroundColor: '#f3e5f5', color: '#9c27b0' },
  statusDefault: { backgroundColor: '#f5f5f5', color: '#666' },
  orderCustomer: {
    fontSize: 14,
    color: '#333',
    marginBottom: 2,
  },
  orderRestaurant: {
    fontSize: 12,
    color: '#666',
    marginBottom: 5,
  },
  orderAmount: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#e91e63',
  },
});

export default AdminDashboard;
