import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Bell, Megaphone, CheckCircle2, Clock } from 'lucide-react';
import { Announcement } from '@/types';
import { DataPagination } from '@/components/ui/data-pagination';
import { useClientPagination } from '@/hooks/usePagination';

interface NotificationsTabProps {
  announcements: Announcement[];
}

export const NotificationsTab = ({ announcements }: NotificationsTabProps) => {
  const { pageItems, pagination } = useClientPagination(announcements, { storageKey: 'notifications' });
  return (
  <div className="space-y-6">
    <div className="flex flex-wrap justify-between items-center gap-3">
      <h2 className="text-2xl font-semibold tabular-nums tracking-tight text-gray-900 tracking-tight">Notifications & Announcements</h2>
      <Button variant="outline" size="sm">Mark all as read</Button>
    </div>
    
    <Card className="border-none shadow-xl bg-white/60 backdrop-blur-md">
      <CardHeader className="border-b border-gray-100">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <Bell className="h-5 w-5 text-blue-600" />
          Recent Activity
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        <div className="space-y-4">
          {announcements.length === 0 ? (
            <div className="text-center py-12 text-gray-400 italic">
              No new notifications found.
            </div>
          ) : (
            pageItems.map((announcement) => (
              <div 
                key={announcement.id} 
                className="flex items-start gap-4 p-5 rounded-2xl bg-white border border-gray-50 shadow-sm relative overflow-hidden"
              >
                
                <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center flex-shrink-0">
                  <Megaphone className="w-6 h-6 text-blue-600" />
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <h4 className="font-bold text-gray-900 truncate">
                      {announcement.title}
                    </h4>
                  </div>
                  <p className="text-sm text-gray-600 line-clamp-2 leading-relaxed">
                    {announcement.content}
                  </p>
                  <div className="flex items-center gap-4 mt-3">
                    <div className="flex items-center gap-1.5 text-xs text-gray-400">
                      <Clock className="w-3.5 h-3.5 text-gray-300" />
                      {new Date(announcement.createdAt).toLocaleDateString(undefined, { 
                        month: 'short', 
                        day: 'numeric', 
                        year: 'numeric' 
                      })}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-gray-400 capitalize">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      Broadcast: {announcement.target}
                    </div>
                  </div>
                </div>
                
                <div className="flex flex-col gap-2">
                  <Button size="sm" variant="ghost" className="h-8 px-3 text-xs text-gray-500 hover:text-blue-600 hover:bg-blue-50">
                    Dismiss
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
        <DataPagination {...pagination} itemLabel="notifications" />
      </CardContent>
    </Card>
  </div>
  );
};

