import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Bell, Megaphone, CheckCircle2, Clock } from 'lucide-react';
import { Announcement } from '@/types';

interface NotificationsTabProps {
  announcements: Announcement[];
}

export const NotificationsTab = ({ announcements }: NotificationsTabProps) => (
  <div className="space-y-6">
    <div className="flex flex-wrap justify-between items-center gap-3">
      <h2 className="text-2xl font-bold text-gray-900 tracking-tight">Notifications & Announcements</h2>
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
            announcements.map((announcement) => (
              <div 
                key={announcement.id} 
                className="flex items-start gap-4 p-5 rounded-2xl bg-white border border-gray-50 shadow-sm hover:shadow-md hover:border-blue-100 transition-all duration-300 group relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Badge className="bg-blue-50 text-blue-600 hover:bg-blue-50 border-none text-[10px]">NEW</Badge>
                </div>
                
                <div className="w-12 h-12 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-inner group-hover:scale-110 transition-transform duration-300">
                  <Megaphone className="w-6 h-6 text-blue-600" />
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <h4 className="font-bold text-gray-900 truncate pr-8 group-hover:text-blue-700 transition-colors">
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
      </CardContent>
    </Card>
  </div>
);

