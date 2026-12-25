
import Lesson2Sidebar from "@/components/Lesson2Sidebar";

type Lesson2LayoutProps = {
  children: React.ReactNode;
};

export default function Lesson2Layout({
  children,
}: Lesson2LayoutProps) {
  return (
    <div className="min-h-screen">
      <Lesson2Sidebar />

      <div className="min-h-screen min-w-0 lg:pl-64">
        {children}
      </div>
    </div>
  );
}
