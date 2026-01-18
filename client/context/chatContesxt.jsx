import { Children, createContext } from "react";

export const chatContext = createContext();
export const ChatProvider = ({ Children }) =>{
    const value = {

    }
    return (
        <chatContext.Provider value={value}>
            {Children}
        </chatContext.Provider>
    )
}