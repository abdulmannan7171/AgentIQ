/**
 * PosProductRouter — entry point and sub-router for the POS / PharmaCare product.
 *
 * Handles all routes under /products/pos/*. Each route renders its own
 * PosLayout internally so this file stays thin.
 */

import { Switch, Route, Redirect } from "wouter";
import { PosDashboard }  from "./pos/PosDashboard";
import { AllMedicines }  from "./pos/inventory/AllMedicines";
import { LowStock }      from "./pos/inventory/LowStock";
import { Expired }       from "./pos/inventory/Expired";
import { AddInventory }  from "./pos/inventory/AddInventory";
import { PosOrders }     from "./pos/PosOrders";
import { PosRegisters }  from "./pos/PosRegisters";
import { PosCustomers }  from "./pos/PosCustomers";

export function PosProductRouter() {
  return (
    <Switch>
      {/* Default: redirect / → /dashboard */}
      <Route path="/">
        <Redirect to="/dashboard" />
      </Route>

      {/* Dashboard */}
      <Route path="/dashboard" component={PosDashboard} />

      {/* Inventory */}
      <Route path="/inventory">
        <Redirect to="/inventory/all" />
      </Route>
      <Route path="/inventory/all"       component={AllMedicines} />
      <Route path="/inventory/low-stock" component={LowStock}     />
      <Route path="/inventory/expired"   component={Expired}      />
      <Route path="/inventory/add"       component={AddInventory} />

      {/* Orders */}
      <Route path="/orders" component={PosOrders} />

      {/* Registers */}
      <Route path="/registers" component={PosRegisters} />

      {/* Customers */}
      <Route path="/customers" component={PosCustomers} />

      {/* Catch-all: back to dashboard */}
      <Route>
        <Redirect to="/dashboard" />
      </Route>
    </Switch>
  );
}
