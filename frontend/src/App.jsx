import { BrowserRouter, Routes, Route } from "react-router-dom";
import GroupBoardingSystem from "./components/GroupBoardingSystem";
import JoinPage from "./components/JoinPage";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<GroupBoardingSystem />} />
        <Route path="/join/:groupId" element={<JoinPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
