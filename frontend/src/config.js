// Purchase and sales orders work the same way - only these settings differ
export const ORDER_TYPES = {
  purchase: {
    title: "Purchase Orders",
    single: "Purchase Order",
    endpoint: "/purchase-orders",
    partyLabel: "Supplier",
    partyField: "supplier_id",
    partyEndpoint: "/suppliers",
  },
  sales: {
    title: "Sales Orders",
    single: "Sales Order",
    endpoint: "/sales-orders",
    partyLabel: "Customer",
    partyField: "customer_id",
    partyEndpoint: "/customers",
  },
};
