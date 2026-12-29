import type { ReactNode } from "react";

// Types for AuthContext.jsx. The context value was untyped before; it stays loose on purpose.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const UserAuth: () => any;
export const AuthContextProvider: (props: { children: ReactNode }) => ReactNode;
