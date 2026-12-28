import { createContext } from "react";

// The ID that a FormGroup's label and control should share
const FormGroupContext = createContext<string | undefined>(undefined);

export default FormGroupContext;
