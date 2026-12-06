import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./AuthContext";
import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";
import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import OrderDetail from "./pages/OrderDetail";
import OrderForm from "./pages/OrderForm";
import Orders from "./pages/Orders";
import Parties from "./pages/Parties";
import Products from "./pages/Products";
import Reports from "./pages/Reports";
import StockMovements from "./pages/StockMovements";
import Users from "./pages/Users";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />

          {/* Everything below needs login */}
          <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
            <Route index element={<Dashboard />} />
            <Route path="products" element={<Products />} />
            <Route path="suppliers" element={<Parties key="suppliers" type="suppliers" />} />
            <Route path="customers" element={<Parties key="customers" type="customers" />} />

            <Route path="purchase-orders" element={<Orders key="po" type="purchase" />} />
            <Route path="purchase-orders/new" element={<OrderForm key="po-new" type="purchase" />} />
            <Route path="purchase-orders/:id" element={<OrderDetail key="po-detail" type="purchase" />} />
            <Route path="purchase-orders/:id/edit" element={<OrderForm key="po-edit" type="purchase" />} />

            <Route path="sales-orders" element={<Orders key="so" type="sales" />} />
            <Route path="sales-orders/new" element={<OrderForm key="so-new" type="sales" />} />
            <Route path="sales-orders/:id" element={<OrderDetail key="so-detail" type="sales" />} />
            <Route path="sales-orders/:id/edit" element={<OrderForm key="so-edit" type="sales" />} />

            <Route path="stock-movements" element={<StockMovements />} />
            <Route path="reports" element={<ProtectedRoute roles={["admin", "manager"]}><Reports /></ProtectedRoute>} />
            <Route path="users" element={<ProtectedRoute roles={["admin"]}><Users /></ProtectedRoute>} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
