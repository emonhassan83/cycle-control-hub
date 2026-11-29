import { combineReducers, configureStore, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { CartLine, VehicleSelection } from "@/types";

/* ------------------------------------------------------------------ cart */

interface CartState {
  lines: CartLine[];
}

const cartSlice = createSlice({
  name: "cart",
  initialState: { lines: [] } as CartState,
  reducers: {
    addLine(state, { payload }: PayloadAction<CartLine>) {
      const existing = state.lines.find((l) => l.kind === payload.kind && l.refId === payload.refId && l.kind === "product");
      if (existing) existing.quantity += payload.quantity;
      else state.lines.push(payload);
    },
    setQuantity(state, { payload }: PayloadAction<{ id: string; quantity: number }>) {
      const line = state.lines.find((l) => l.id === payload.id);
      if (line) line.quantity = Math.max(1, Math.min(99, payload.quantity));
    },
    removeLine(state, { payload }: PayloadAction<string>) {
      state.lines = state.lines.filter((l) => l.id !== payload);
    },
    clearCart(state) {
      state.lines = [];
    },
  },
});

/* --------------------------------------------------------------- compare */

const COMPARE_LIMIT = 3;

const compareSlice = createSlice({
  name: "compare",
  initialState: { modelIds: [] as string[] },
  reducers: {
    toggleCompare(state, { payload }: PayloadAction<string>) {
      if (state.modelIds.includes(payload)) state.modelIds = state.modelIds.filter((id) => id !== payload);
      else if (state.modelIds.length < COMPARE_LIMIT) state.modelIds.push(payload);
    },
    clearCompare(state) {
      state.modelIds = [];
    },
  },
});

/* -------------------------------------------------------------- wishlist */

const wishlistSlice = createSlice({
  name: "wishlist",
  initialState: { ids: [] as string[] },
  reducers: {
    toggleWishlist(state, { payload }: PayloadAction<string>) {
      state.ids = state.ids.includes(payload) ? state.ids.filter((id) => id !== payload) : [...state.ids, payload];
    },
  },
});

/* --------------------------------------------------------------- vehicle */

const vehicleSlice = createSlice({
  name: "vehicle",
  initialState: { selected: null as VehicleSelection | null },
  reducers: {
    selectVehicle(state, { payload }: PayloadAction<VehicleSelection | null>) {
      state.selected = payload;
    },
  },
});

/* ------------------------------------------------------------------- app */

/** `hydrated` turns true once persisted client state has been restored after mount. */
const appSlice = createSlice({
  name: "app",
  initialState: { hydrated: false },
  reducers: {},
});

/* ----------------------------------------------------------------- store */

const rootReducer = combineReducers({
  app: appSlice.reducer,
  cart: cartSlice.reducer,
  compare: compareSlice.reducer,
  wishlist: wishlistSlice.reducer,
  vehicle: vehicleSlice.reducer,
});

export type RootState = ReturnType<typeof rootReducer>;

const HYDRATE = "app/hydrate";

/** Replaces client state with what was persisted in localStorage (after mount, to avoid hydration mismatch). */
export const hydrateState = (state: Partial<RootState>) => ({ type: HYDRATE, payload: state });

const reducerWithHydrate = (state: RootState | undefined, action: { type: string; payload?: unknown }) => {
  if (action.type === HYDRATE && state) {
    return { ...state, ...(action.payload as Partial<RootState>), app: { hydrated: true } };
  }
  return rootReducer(state, action);
};

export const makeStore = () =>
  configureStore({
    reducer: reducerWithHydrate,
  });

export type AppStore = ReturnType<typeof makeStore>;
export type AppDispatch = AppStore["dispatch"];

export const { addLine, setQuantity, removeLine, clearCart } = cartSlice.actions;
export const { toggleCompare, clearCompare } = compareSlice.actions;
export const { toggleWishlist } = wishlistSlice.actions;
export const { selectVehicle } = vehicleSlice.actions;
export { COMPARE_LIMIT };

/* selectors */
export const selectCartLines = (s: RootState) => s.cart.lines;
export const selectCartCount = (s: RootState) => s.cart.lines.reduce((n, l) => n + l.quantity, 0);
export const selectCartSubtotal = (s: RootState) => s.cart.lines.reduce((n, l) => n + l.unitPrice * l.quantity, 0);
export const selectCompareIds = (s: RootState) => s.compare.modelIds;
export const selectWishlist = (s: RootState) => s.wishlist.ids;
export const selectVehicleSel = (s: RootState) => s.vehicle.selected;
export const selectHydrated = (s: RootState) => s.app.hydrated;
