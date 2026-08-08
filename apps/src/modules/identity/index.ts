export { auth, type AuthSession } from "./infrastructure/auth";
export type { AddressRecord, CustomerRecord } from "./infrastructure/customer-repository";
export {
  addressesFor,
  claimGuestCustomers,
  createGuestCustomer,
  findCustomerById,
  findCustomerByUserId,
  saveAddress
} from "./infrastructure/customer-repository";
export type { UserRole, Viewer } from "./application/session";
export {
  currentCustomer,
  currentViewer,
  isStaff,
  requireCustomer,
  requireStaff
} from "./application/session";
