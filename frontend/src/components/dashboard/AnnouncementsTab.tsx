import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Checkbox } from '@/components/ui/checkbox';
import { Trash2, Megaphone, Send, Clock, User as UserIcon, Search, Users, CheckCircle2 } from 'lucide-react';
import { memberService } from '@/services/memberService';
import { Announcement, User } from '@/types';
import { toast } from 'sonner';
import { DataPagination } from '@/components/ui/data-pagination';
import { useClientPagination } from '@/hooks/usePagination';

interface AnnouncementsTabProps {
  user: User;
}

export const AnnouncementsTab = ({ user }: AnnouncementsTabProps) => {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  
  // Member list for custom targeting
  const [members, setMembers] = useState<User[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Form state
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [target, setTarget] = useState<'all' | 'individual' | 'student' | 'institutional' | 'custom'>('all');
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  // History is short and already in memory, so it is paged on the client with the shared footer.
  const { pageItems: historyPage, pagination: historyPager } = useClientPagination(announcements, { storageKey: 'announcements' });

  const fetchAnnouncements = async () => {
    setLoading(true);
    try {
      const data = await memberService.getAnnouncements();
      setAnnouncements(data);
    } catch (error) {
      toast.error('Failed to load announcements');
    } finally {
      setLoading(false);
    }
  };

  const fetchMembers = async () => {
    try {
      const data = await memberService.getMembers();
      setMembers(data);
    } catch (error) {
      console.error('Failed to fetch members:', error);
    }
  };

  useEffect(() => {
    fetchAnnouncements();
    fetchMembers();
  }, []);

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !content) return;
    if (target === 'custom' && selectedMemberIds.length === 0) {
      toast.error('Please select at least one recipient');
      return;
    }

    setLoading(true);
    try {
      const result = await memberService.createAnnouncement({
        title,
        content,
        target,
        senderId: user.id,
        recipientIds: target === 'custom' ? selectedMemberIds : undefined
      });
      const emailed = result?.emailed ?? 0;
      const skipped = result?.skippedNoConsent ?? 0;
      toast.success('Announcement published in the dashboard',
        { description: `${emailed} e-mailed.${skipped ? ` ${skipped} not e-mailed because they did not agree to receive communications.` : ''}` });
      setTitle('');
      setContent('');
      setTarget('all');
      setSelectedMemberIds([]);
      setIsCreating(false);
      fetchAnnouncements();
    } catch (error) {
      toast.error('Failed to send announcement');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    if (!confirm('Are you sure you want to delete this announcement?')) return;

    try {
      await memberService.deleteAnnouncement(id);
      toast.success('Announcement removed');
      fetchAnnouncements();
    } catch (error) {
      toast.error('Failed to delete announcement');
    }
  };

  const filteredMembers = members.filter(m => 
    `${m.firstName} ${m.lastName} ${m.email}`.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const toggleMemberSelection = (memberId: string) => {
    setSelectedMemberIds(prev => 
      prev.includes(memberId) 
        ? prev.filter(id => id !== memberId) 
        : [...prev, memberId]
    );
  };

  const handleSelectAllCustom = () => {
    if (selectedMemberIds.length === filteredMembers.length) {
      setSelectedMemberIds([]);
    } else {
      setSelectedMemberIds(filteredMembers.map(m => m.id));
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto min-w-0">
      <div className="flex flex-wrap justify-between items-center gap-4 bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-gray-900 flex items-center gap-3">
            <Megaphone className="h-8 w-8 text-blue-600" />
            Announcements Central
          </h2>
          <p className="text-gray-500 mt-1">Broadcast official communications and targeted broadcasts to your members.</p>
        </div>
        <Button 
          onClick={() => setIsCreating(!isCreating)}
          className={isCreating ? "bg-red-50 text-red-600 hover:bg-red-100 shadow-none" : "bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-100"}
          size="lg"
        >
          {isCreating ? 'Cancel Draft' : (
            <>
              <Megaphone className="mr-2 h-5 w-5" />
              Compose New
            </>
          )}
        </Button>
      </div>

      {isCreating && (
        <Card className="border-none shadow-2xl bg-white overflow-hidden animate-in fade-in zoom-in-95 duration-500">
          <div className="h-2 bg-blue-600" />
          <CardHeader className="pb-4">
            <CardTitle className="text-xl">Dispatch Announcement</CardTitle>
            <CardDescription>Draft your message and select your target audience.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateAnnouncement} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="md:col-span-2 space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="title" className="text-gray-700 font-semibold">Broadcast Title</Label>
                    <Input 
                      id="title" 
                      placeholder="e.g., Upcoming Annual General Meeting" 
                      className="border-gray-200 focus:ring-blue-500 h-11"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="content" className="text-gray-700 font-semibold">Message Content</Label>
                    <Textarea 
                      id="content" 
                      placeholder="Your announcement details here..." 
                      className="min-h-[220px] border-gray-200 focus:ring-blue-500 resize-none p-4 text-base"
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-4 bg-gray-50/50 p-4 rounded-xl border border-gray-100">
                  <div className="space-y-2">
                    <Label htmlFor="target" className="text-gray-700 font-semibold">Target Audience</Label>
                    <Select 
                      value={target} 
                      onValueChange={(value: 'all' | 'individual' | 'student' | 'institutional' | 'custom') => setTarget(value)}
                    >
                      <SelectTrigger id="target" className="h-11 bg-white border-gray-200">
                        <SelectValue placeholder="Select target" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Active Members</SelectItem>
                        <SelectItem value="individual">Individual Members</SelectItem>
                        <SelectItem value="student">Student Members</SelectItem>
                        <SelectItem value="institutional">Institutional Members</SelectItem>
                        <SelectItem value="custom">Select Specific Members</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {target === 'custom' && (
                    <div className="space-y-4 animate-in slide-in-from-right-4 duration-300">
                      <div className="relative">
                        <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                        <Input 
                          placeholder="Search members..." 
                          className="pl-10 h-10 bg-white border-gray-200 text-sm" 
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                        />
                      </div>
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                          {selectedMemberIds.length} Selected
                        </span>
                        <Button 
                          type="button" 
                          variant="ghost" 
                          size="sm" 
                          className="h-7 text-[11px] text-blue-600 hover:text-blue-700 font-bold"
                          onClick={handleSelectAllCustom}
                        >
                          {selectedMemberIds.length === filteredMembers.length ? 'Deselect All' : 'Select All'}
                        </Button>
                      </div>
                      <ScrollArea className="h-[200px] rounded-lg border border-gray-200 bg-white p-2">
                        <div className="space-y-1">
                          {filteredMembers.map((m) => (
                            <div 
                              key={m.id} 
                              className={`flex items-center space-x-3 p-2 rounded-md transition-colors cursor-pointer hover:bg-blue-50 ${
                                selectedMemberIds.includes(m.id) ? 'bg-blue-50' : ''
                              }`}
                              onClick={() => toggleMemberSelection(m.id)}
                            >
                              <Checkbox 
                                checked={selectedMemberIds.includes(m.id)}
                                onCheckedChange={() => toggleMemberSelection(m.id)}
                                className="pointer-events-none"
                              />
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-gray-900 truncate">
                                  {m.firstName} {m.lastName}
                                </p>
                                <p className="text-[10px] text-gray-500 truncate">{m.email}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </ScrollArea>
                    </div>
                  )}
                  
                  <div className="pt-4 border-t border-gray-200 mt-4">
                    <p className="text-[11px] text-gray-400 leading-tight">
                      Note: Targeted announcements will generate real-time toast notifications for all selected recipients.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t">
                <Button type="button" variant="ghost" onClick={() => setIsCreating(false)} className="px-8">
                  Cancel
                </Button>
                <Button type="submit" disabled={loading} className="bg-blue-600 hover:bg-blue-700 px-8 shadow-lg shadow-blue-100">
                  {loading ? 'Processing Broadcast...' : (
                    <>
                      <Send className="mr-2 h-4 w-4" />
                      Send Broadcast
                    </>
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card className="border-none shadow-xl bg-white/60 backdrop-blur-md">
        <CardHeader className="border-b border-gray-100/50 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-xl flex items-center gap-2">
                <Clock className="h-5 w-5 text-gray-400" />
                Announcement History
              </CardTitle>
              <CardDescription>Track previous communications and member outreach.</CardDescription>
            </div>
            <div className="flex gap-2">
              <span className="flex items-center gap-1 text-xs font-medium text-gray-500 px-3 py-1 bg-gray-100 rounded-full">
                <Users className="w-3.5 h-3.5" />
                {announcements.length} Total
              </span>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="space-y-4">
            {announcements.length === 0 ? (
              <div className="text-center py-20 bg-gray-50/50 rounded-2xl border-2 border-dashed border-gray-200">
                <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Megaphone className="h-10 w-10 text-gray-300" />
                </div>
                <h3 className="text-lg font-bold text-gray-400">No History Found</h3>
                <p className="text-gray-400 max-w-xs mx-auto">Once you send your first broadcast, it will appear here for tracking.</p>
              </div>
            ) : (
              historyPage.map((announcement) => (
                <div 
                  key={announcement.id} 
                  className="group relative bg-white rounded-xl border border-gray-100 p-6 shadow-sm"
                >
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <span className={`text-[10px] px-3 py-1 rounded-full font-bold uppercase tracking-wider flex items-center gap-1 ${
                          announcement.target === 'all' 
                            ? 'bg-blue-50 text-blue-600 border border-blue-100' 
                            : announcement.target === 'institutional'
                              ? 'bg-purple-50 text-purple-600 border border-purple-100'
                              : 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                        }`}>
                          {announcement.target === 'custom' && <CheckCircle2 className="w-3 h-3" />}
                          Target: {announcement.target}
                        </span>
                        <span className="text-[11px] text-gray-400 font-medium">
                          Sent {new Date(announcement.createdAt).toLocaleDateString(undefined, { 
                            month: 'short', 
                            day: 'numeric', 
                            year: 'numeric' 
                          })}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-gray-900 group-hover:text-blue-700 transition-colors uppercase tracking-tight">
                        {announcement.title}
                      </h3>
                    </div>
                    
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-full"
                      onClick={() => handleDeleteAnnouncement(announcement.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  
                  <div className="mt-4 p-4 rounded-xl bg-gray-50/50 text-gray-700 text-sm leading-relaxed whitespace-pre-wrap border border-gray-50">
                    {announcement.content}
                  </div>
                  
                  <div className="mt-4 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 text-gray-400">
                      <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center text-[10px] font-bold text-blue-600 border border-blue-200 shadow-sm">
                        {announcement.sender?.firstName?.[0] || 'S'}
                      </div>
                      <span>
                        Author: <span className="font-bold text-gray-600">{announcement.sender ? `${announcement.sender.firstName} ${announcement.sender.lastName}` : 'System'}</span>
                      </span>
                    </div>
                    {announcement.target === 'custom' && (
                      <span className="text-blue-600 font-bold bg-blue-50 px-2 py-1 rounded">
                        Targeted Broadcast
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
          <DataPagination {...historyPager} itemLabel="announcements" />
        </CardContent>
      </Card>
    </div>
  );
};
