import Sidebar from "../components/Sidebar";
import SellerTopBar from "../components/SellerTopBar";
import SellerMessages from "../components/messages/SellerMessages";

export default function Messages() {
  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        <SellerTopBar />
        <div className="flex-1 min-h-0 overflow-hidden">
          <SellerMessages />
        </div>
      </div>
    </div>
  );
}
