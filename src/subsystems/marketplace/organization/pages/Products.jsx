import React, { useState, useRef, useEffect } from "react";
import Sidebar from "../components/Sidebar";
import SellerTopBar from "../components/SellerTopBar";
import ProductList from "../components/products/ProductList";
import AddProduct from "../components/products/AddProduct";
import EditProduct from "../components/products/EditProduct";
import { useProducts } from "../components/products/useProducts";

import "../components/products/Products.css";

export default function Products() {
  const [currentView, setCurrentView] = useState("list"); // 'list' | 'add' | 'edit'
  const [editingProduct, setEditingProduct] = useState(null);
  const mainRef = useRef(null);

  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTo({ top: 0, behavior: "instant" });
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [currentView]);

  const productsHook = useProducts();
  const storeInfo = productsHook.storeInfo;

  const handleAddProduct = () => setCurrentView("add");

  const handleEditProduct = (product) => {
    setEditingProduct(product);
    setCurrentView("edit");
  };

  const handleBackToList = () => {
    setCurrentView("list");
    setEditingProduct(null);
  };

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] relative">
      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0">
        <SellerTopBar
          storeName={storeInfo.name}
          storeLocation={storeInfo.pickupLocation}
        />

        <main ref={mainRef} className="p-6 sm:p-8 space-y-6 flex-1 overflow-y-auto max-w-7xl w-full mx-auto">
          {currentView === "list" && (
            <ProductList
              paginatedProducts={productsHook.paginatedProducts}
              totalItems={productsHook.totalItems}
              currentPage={productsHook.currentPage}
              totalPages={productsHook.totalPages}
              startIndex={productsHook.startIndex}
              endIndex={productsHook.endIndex}
              onPageChange={productsHook.onPageChange}
              metrics={productsHook.metrics}
              searchTerm={productsHook.searchTerm}
              setSearchTerm={productsHook.setSearchTerm}
              appliedFilters={productsHook.appliedFilters}
              activeFiltersCount={productsHook.activeFiltersCount}
              applyFilters={productsHook.applyFilters}
              clearAllFilters={productsHook.clearAllFilters}
              sortBy={productsHook.sortBy}
              setSortBy={productsHook.setSortBy}
              onAddProduct={handleAddProduct}
              onEditProduct={handleEditProduct}
              deleteProduct={productsHook.deleteProduct}
              onToggleAvailability={productsHook.toggleAvailability}
              categories={productsHook.categories}
              loading={productsHook.loading}
              error={productsHook.error}
              onRefresh={productsHook.fetchProducts}
            />
          )}

          {currentView === "add" && (
            <AddProduct
              categories={productsHook.categories}
              onAddProduct={productsHook.addProduct}
              onCancel={handleBackToList}
            />
          )}

          {currentView === "edit" && (
            <EditProduct
              product={editingProduct}
              categories={productsHook.categories}
              onUpdateProduct={productsHook.editProduct}
              onCancel={handleBackToList}
            />
          )}
        </main>
      </div>
    </div>
  );
}
