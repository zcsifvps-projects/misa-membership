import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Clock3, TrendingUp } from "lucide-react";

const Earnings = () => {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
      <Card className="w-full max-w-xl border-0 shadow-xl">
        <CardHeader className="text-center space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100">
            <TrendingUp className="h-8 w-8 text-emerald-700" />
          </div>
          <div className="space-y-2">
            <CardTitle className="text-3xl text-gray-900">Earnings</CardTitle>
            <p className="text-gray-600">
              This module is on the way and will be available soon.
            </p>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-4 text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-amber-100 px-3 py-1 text-sm font-medium text-amber-800">
            <Clock3 className="h-4 w-4" />
            Coming Soon
          </div>
          <Link to="/dashboard">
            <Button>Back to Dashboard</Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
};

export default Earnings;
