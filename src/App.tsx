import { useState, useEffect, useMemo } from 'react';

// --- Types ---
type Tag = 'Improvement' | 'Risk' | 'Benefit';
type Scope = 'College' | 'City' | 'National' | 'Global';
type Category = 'Education' | 'Tech' | 'Health' | 'Culture' | 'Policy';

interface Comment {
  id: string;
  text: string;
  tag: Tag;
  upvotes: number;
  timestamp: number;
}

interface Topic {
  id: string;
  title: string;
  scope: Scope;
  category: Category;
  pollQuestion: string;
  pollOptions: string[];
  votes: Record<number, number>;
  comments: Comment[];
}

interface UserData {
  votedTopics: string[]; // topic IDs
  upvotedComments: string[]; // comment IDs
}

// --- Constants ---
const SCOPE_COLORS: Record<Scope, string> = {
  College: 'bg-blue-100 text-blue-800 border-blue-200',
  City: 'bg-purple-100 text-purple-800 border-purple-200',
  National: 'bg-orange-100 text-orange-800 border-orange-200',
  Global: 'bg-green-100 text-green-800 border-green-200',
};

const TAG_ICONS: Record<Tag, string> = {
  Improvement: '💡',
  Risk: '⚠️',
  Benefit: '✅',
};

const SEED_TOPICS: Topic[] = [
  {
    id: '1',
    title: 'Should phones be banned in college classrooms?',
    scope: 'College',
    category: 'Education',
    pollQuestion: 'Your stance on phone usage:',
    pollOptions: ['Yes, always', 'Only during lectures', 'No, never'],
    votes: { 0: 12, 1: 25, 2: 8 },
    comments: [
      { id: 'c1', text: 'Distraction is the biggest issue.', tag: 'Risk', upvotes: 5, timestamp: Date.now() - 100000 },
      { id: 'c2', text: 'Can be used for research in class.', tag: 'Benefit', upvotes: 3, timestamp: Date.now() - 50000 },
      { id: 'c3', text: 'Maybe have designated tech zones.', tag: 'Improvement', upvotes: 2, timestamp: Date.now() - 20000 },
    ],
  },
  {
    id: '2',
    title: 'Is remote work hurting social skills?',
    scope: 'City',
    category: 'Culture',
    pollQuestion: 'Do you feel remote work impacts social interaction?',
    pollOptions: ['Yes, significantly', 'Somewhat', "No, it's fine"],
    votes: { 0: 45, 1: 30, 2: 55 },
    comments: [
      { id: 'c4', text: 'I feel more isolated than ever.', tag: 'Risk', upvotes: 10, timestamp: Date.now() - 150000 },
      { id: 'c5', text: 'Gives more time for family.', tag: 'Benefit', upvotes: 15, timestamp: Date.now() - 80000 },
      { id: 'c6', text: 'Virtual coffee breaks help a bit.', tag: 'Improvement', upvotes: 4, timestamp: Date.now() - 30000 },
    ],
  },
  {
    id: '3',
    title: 'Should AI be a mandatory school subject?',
    scope: 'Global',
    category: 'Tech',
    pollQuestion: 'When should AI education start?',
    pollOptions: ['Yes, from school', 'Only in college', 'Not necessary'],
    votes: { 0: 1200, 1: 400, 2: 100 },
    comments: [
      { id: 'c7', text: 'Essential for the future job market.', tag: 'Benefit', upvotes: 50, timestamp: Date.now() - 200000 },
      { id: 'c8', text: 'Might be too complex for kids.', tag: 'Risk', upvotes: 12, timestamp: Date.now() - 120000 },
      { id: 'c9', text: 'Focus on ethics of AI first.', tag: 'Improvement', upvotes: 25, timestamp: Date.now() - 40000 },
    ],
  },
];

// --- Helper Functions ---
const getScopeFromVotes = (votes: number): Scope => {
  if (votes >= 1000) return 'Global';
  if (votes >= 200) return 'National';
  if (votes >= 50) return 'City';
  return 'College';
};

const getSentiment = (comments: Comment[]) => {
  let score = 0;
  const counts = { Benefit: 0, Risk: 0, Improvement: 0 };
  
  comments.forEach(c => {
    counts[c.tag]++;
    if (c.tag === 'Benefit') score += 1;
    if (c.tag === 'Risk') score -= 1;
  });

  let label = 'Neutral';
  let verdict = 'Community is divided on this topic';

  if (score > 0) label = 'Positive';
  else if (score < 0) label = 'Concern-heavy';

  if (score >= 3) verdict = 'Community strongly supports this';
  else if (score >= 1) verdict = 'Community leans positive with some concerns';
  else if (score === 0) verdict = 'Community is divided on this topic';
  else if (score >= -2) verdict = 'Community sees more risks than benefits';
  else verdict = 'Community strongly opposes this';

  return { label, score, counts, verdict };
};

// --- Main App Component ---
export default function App() {
  const [topics, setTopics] = useState<Topic[]>(() => {
    const saved = localStorage.getItem('voiceup_topics');
    return saved ? JSON.parse(saved) : SEED_TOPICS;
  });

  const [userData, setUserData] = useState<UserData>(() => {
    const saved = localStorage.getItem('voiceup_userdata');
    return saved ? JSON.parse(saved) : { votedTopics: [], upvotedComments: [] };
  });

  const [view, setView] = useState<{ type: 'feed' } | { type: 'detail'; topicId: string } | { type: 'create' }>({ type: 'feed' });

  useEffect(() => {
    localStorage.setItem('voiceup_topics', JSON.stringify(topics));
  }, [topics]);

  useEffect(() => {
    localStorage.setItem('voiceup_userdata', JSON.stringify(userData));
  }, [userData]);

  // Derived State
  const currentTopic = view.type === 'detail' ? topics.find(t => t.id === view.topicId) : null;

  // --- Handlers ---
  const handleVote = (topicId: string, optionIndex: number) => {
    setTopics(prev => prev.map(t => {
      if (t.id === topicId) {
        const newVotes = { ...t.votes, [optionIndex]: (t.votes[optionIndex] || 0) + 1 };
        const totalVotes = Object.values(newVotes).reduce((a, b) => a + b, 0);
        return { ...t, votes: newVotes, scope: getScopeFromVotes(totalVotes) };
      }
      return t;
    }));
    setUserData(prev => ({ ...prev, votedTopics: [...prev.votedTopics, topicId] }));
  };

  const handleAddComment = (topicId: string, text: string, tag: Tag) => {
    const newComment: Comment = {
      id: Math.random().toString(36).substr(2, 9),
      text,
      tag,
      upvotes: 0,
      timestamp: Date.now(),
    };
    setTopics(prev => prev.map(t => {
      if (t.id === topicId) return { ...t, comments: [newComment, ...t.comments] };
      return t;
    }));
  };

  const handleUpvoteComment = (topicId: string, commentId: string) => {
    if (userData.upvotedComments.includes(commentId)) return;
    setTopics(prev => prev.map(t => {
      if (t.id === topicId) {
        return {
          ...t,
          comments: t.comments.map(c => c.id === commentId ? { ...c, upvotes: c.upvotes + 1 } : c)
        };
      }
      return t;
    }));
    setUserData(prev => ({ ...prev, upvotedComments: [...prev.upvotedComments, commentId] }));
  };

  const handleCreateTopic = (newTopic: Omit<Topic, 'id' | 'votes' | 'comments'>) => {
    const topic: Topic = {
      ...newTopic,
      id: Math.random().toString(36).substr(2, 9),
      votes: {},
      comments: [],
    };
    setTopics([topic, ...topics]);
    setView({ type: 'feed' });
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 font-sans p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <header className="flex justify-between items-center mb-8">
          <h1 
            className="text-3xl font-bold text-indigo-600 cursor-pointer"
            onClick={() => setView({ type: 'feed' })}
          >
            VoiceUp
          </h1>
          {view.type === 'feed' && (
            <button 
              onClick={() => setView({ type: 'create' })}
              className="bg-indigo-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-indigo-700 transition"
            >
              + New Topic
            </button>
          )}
        </header>

        {/* Content */}
        {view.type === 'feed' && (
          <TopicFeed 
            topics={topics} 
            onSelect={(id) => setView({ type: 'detail', topicId: id })} 
          />
        )}
        
        {view.type === 'detail' && currentTopic && (
          <TopicDetail 
            topic={currentTopic} 
            userVoted={userData.votedTopics.includes(currentTopic.id)}
            upvotedComments={userData.upvotedComments}
            onBack={() => setView({ type: 'feed' })}
            onVote={(idx) => handleVote(currentTopic.id, idx)}
            onComment={(text, tag) => handleAddComment(currentTopic.id, text, tag)}
            onUpvote={(cId) => handleUpvoteComment(currentTopic.id, cId)}
          />
        )}

        {view.type === 'create' && (
          <CreateTopicView 
            onCancel={() => setView({ type: 'feed' })}
            onSubmit={handleCreateTopic}
          />
        )}
      </div>
    </div>
  );
}

// --- Sub-components ---

function TopicFeed({ topics, onSelect }: { topics: Topic[], onSelect: (id: string) => void }) {
  return (
    <div className="grid gap-6">
      {topics.map(topic => {
        const totalVotes = Object.values(topic.votes).reduce((a, b) => a + b, 0);
        return (
          <div 
            key={topic.id}
            onClick={() => onSelect(topic.id)}
            className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition cursor-pointer"
          >
            <div className="flex justify-between items-start mb-4">
              <span className={`px-2 py-1 rounded text-xs font-bold border ${SCOPE_COLORS[topic.scope]}`}>
                {topic.scope}
              </span>
              <span className="text-xs text-gray-500 font-medium uppercase tracking-wider">{topic.category}</span>
            </div>
            <h2 className="text-xl font-bold mb-4">{topic.title}</h2>
            <div className="flex gap-4 text-sm text-gray-600">
              <span>🗳️ {totalVotes} votes</span>
              <span>💬 {topic.comments.length} comments</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function TopicDetail({ 
  topic, userVoted, upvotedComments, onBack, onVote, onComment, onUpvote 
}: { 
  topic: Topic, userVoted: boolean, upvotedComments: string[], 
  onBack: () => void, onVote: (idx: number) => void, onComment: (t: string, g: Tag) => void, onUpvote: (id: string) => void 
}) {
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [commentText, setCommentText] = useState('');
  const [commentTag, setCommentTag] = useState<Tag>('Benefit');
  const [sortBy, setSortBy] = useState<'Newest' | 'Top Voted'>('Newest');
  const [showSummary, setShowSummary] = useState(false);

  const totalVotes = Object.values(topic.votes).reduce((a, b) => a + b, 0);
  
  const sortedComments = useMemo(() => {
    return [...topic.comments].sort((a, b) => {
      if (sortBy === 'Top Voted') return b.upvotes - a.upvotes;
      return b.timestamp - a.timestamp;
    });
  }, [topic.comments, sortBy]);

  const summary = useMemo(() => getSentiment(topic.comments), [topic.comments]);

  const leadingOptionIndex = useMemo(() => {
    let max = -1;
    let idx = -1;
    Object.entries(topic.votes).forEach(([i, count]) => {
      if (count > max) {
        max = count;
        idx = parseInt(i);
      }
    });
    return idx;
  }, [topic.votes]);

  return (
    <div className="space-y-8 pb-20">
      <button onClick={onBack} className="text-indigo-600 font-medium hover:underline flex items-center gap-2">
        ← Back to Feed
      </button>

      <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
        <div className="flex justify-between items-start mb-4">
          <span className={`px-2 py-1 rounded text-xs font-bold border ${SCOPE_COLORS[topic.scope]}`}>
            {topic.scope}
          </span>
          <span className="text-xs text-gray-500 font-medium uppercase tracking-wider">{topic.category}</span>
        </div>
        <h2 className="text-2xl font-bold mb-6">{topic.title}</h2>
        
        {/* Poll Section */}
        <div className="mb-8">
          <h3 className="font-semibold mb-4 text-gray-700">{topic.pollQuestion}</h3>
          <div className="space-y-3">
            {topic.pollOptions.map((opt, idx) => {
              const count = topic.votes[idx] || 0;
              const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
              
              return (
                <div key={idx} className="relative">
                  {!userVoted ? (
                    <label className="flex items-center gap-3 p-3 border rounded-lg cursor-pointer hover:bg-gray-50 transition">
                      <input 
                        type="radio" 
                        name="poll" 
                        checked={selectedOption === idx}
                        onChange={() => setSelectedOption(idx)}
                        className="w-4 h-4 text-indigo-600"
                      />
                      <span>{opt}</span>
                    </label>
                  ) : (
                    <div className="space-y-1">
                      <div className="flex justify-between text-sm mb-1">
                        <span>{opt}</span>
                        <span className="font-bold">{pct}%</span>
                      </div>
                      <div className="w-full bg-gray-100 rounded-full h-2.5">
                        <div 
                          className="bg-indigo-600 h-2.5 rounded-full transition-all duration-500" 
                          style={{ width: `${pct}%` }}
                        ></div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {!userVoted && (
            <button 
              disabled={selectedOption === null}
              onClick={() => selectedOption !== null && onVote(selectedOption)}
              className="mt-6 w-full bg-indigo-600 text-white py-3 rounded-lg font-bold hover:bg-indigo-700 disabled:bg-gray-300 transition"
            >
              Vote
            </button>
          )}
          {userVoted && (
            <p className="mt-4 text-sm text-gray-500 text-center font-medium">
              Total votes: {totalVotes}
            </p>
          )}
        </div>
      </div>

      {/* Summary Button */}
      <div className="text-center">
        <button 
          onClick={() => setShowSummary(!showSummary)}
          className="bg-indigo-100 text-indigo-700 px-6 py-2 rounded-full font-bold hover:bg-indigo-200 transition"
        >
          {showSummary ? 'Hide Summary' : '📊 Summarize Community Sentiment'}
        </button>
      </div>

      {/* Algorithmic Summary Panel */}
      {showSummary && (
        <div className="bg-indigo-900 text-white p-8 rounded-2xl shadow-xl border-4 border-indigo-500/30">
          <div className="grid md:grid-cols-2 gap-8">
            <div>
              <div className="flex items-center gap-3 mb-4">
                <span className="text-3xl">📊</span>
                <h3 className="text-xl font-bold">Sentiment: {summary.label}</h3>
              </div>
              <div className="mb-6">
                <p className="text-indigo-200 text-sm mb-1 uppercase tracking-widest font-bold">Leading Opinion</p>
                <p className="text-lg font-semibold">{leadingOptionIndex !== -1 ? topic.pollOptions[leadingOptionIndex] : 'No votes yet'}</p>
              </div>
              <div className="space-y-4">
                <SummaryTagSection 
                  icon="✅" 
                  title="Top Benefits" 
                  comments={topic.comments.filter(c => c.tag === 'Benefit')} 
                />
                <SummaryTagSection 
                  icon="⚠️" 
                  title="Top Risks" 
                  comments={topic.comments.filter(c => c.tag === 'Risk')} 
                />
                <SummaryTagSection 
                  icon="💡" 
                  title="Top Suggestions" 
                  comments={topic.comments.filter(c => c.tag === 'Improvement')} 
                />
              </div>
            </div>
            <div className="bg-indigo-800/50 p-6 rounded-xl border border-indigo-400/20 flex flex-col justify-center items-center text-center">
              <span className="text-4xl mb-4">📝</span>
              <h4 className="text-xl font-bold mb-2">Verdict</h4>
              <p className="text-indigo-100 italic">"{summary.verdict}"</p>
            </div>
          </div>
        </div>
      )}

      {/* Comments Section */}
      <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
        <h3 className="text-xl font-bold mb-6">Comments ({topic.comments.length})</h3>
        
        <div className="mb-8 space-y-4">
          <textarea 
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder="Share your thoughts..."
            className="w-full p-4 border rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition"
            rows={3}
          />
          <div className="flex flex-wrap justify-between gap-4">
            <select 
              value={commentTag}
              onChange={(e) => setCommentTag(e.target.value as Tag)}
              className="p-2 border rounded-lg bg-gray-50 font-medium"
            >
              <option value="Improvement">💡 Improvement</option>
              <option value="Risk">⚠️ Risk</option>
              <option value="Benefit">✅ Benefit</option>
            </select>
            <button 
              disabled={!commentText.trim()}
              onClick={() => {
                onComment(commentText, commentTag);
                setCommentText('');
              }}
              className="bg-indigo-600 text-white px-8 py-2 rounded-lg font-bold hover:bg-indigo-700 disabled:bg-gray-300 transition"
            >
              Post Comment
            </button>
          </div>
        </div>

        <div className="flex justify-end mb-6">
          <div className="flex bg-gray-100 p-1 rounded-lg">
            {(['Newest', 'Top Voted'] as const).map(s => (
              <button 
                key={s}
                onClick={() => setSortBy(s)}
                className={`px-4 py-1.5 rounded-md text-sm font-medium transition ${sortBy === s ? 'bg-white shadow-sm text-indigo-600' : 'text-gray-500 hover:text-gray-700'}`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          {sortedComments.map(comment => (
            <div key={comment.id} className="border-b border-gray-100 pb-6 last:border-0">
              <div className="flex justify-between items-start mb-2">
                <span className="text-sm font-bold bg-gray-100 px-2 py-0.5 rounded flex items-center gap-1">
                  {TAG_ICONS[comment.tag]} {comment.tag}
                </span>
                <button 
                  onClick={() => onUpvote(comment.id)}
                  disabled={upvotedComments.includes(comment.id)}
                  className={`flex items-center gap-1 text-sm font-bold transition ${upvotedComments.includes(comment.id) ? 'text-indigo-600' : 'text-gray-400 hover:text-indigo-600'}`}
                >
                  ▲ {comment.upvotes}
                </button>
              </div>
              <p className="text-gray-800 leading-relaxed">{comment.text}</p>
              <p className="text-xs text-gray-400 mt-2">
                {new Date(comment.timestamp).toLocaleDateString()} at {new Date(comment.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SummaryTagSection({ icon, title, comments }: { icon: string, title: string, comments: Comment[] }) {
  const topTwo = [...comments].sort((a, b) => b.upvotes - a.upvotes).slice(0, 2);
  
  return (
    <div>
      <h4 className="text-sm font-bold text-indigo-300 uppercase tracking-wider mb-2 flex items-center gap-2">
        <span>{icon}</span> {title}
      </h4>
      {topTwo.length > 0 ? (
        <ul className="space-y-1">
          {topTwo.map(c => (
            <li key={c.id} className="text-sm text-indigo-50 flex items-start gap-2">
              <span className="mt-1.5 w-1 h-1 bg-indigo-400 rounded-full shrink-0"></span>
              <span className="line-clamp-2">{c.text}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-indigo-400 italic">No comments yet</p>
      )}
    </div>
  );
}

function CreateTopicView({ onCancel, onSubmit }: { onCancel: () => void, onSubmit: (t: Omit<Topic, 'id' | 'votes' | 'comments'>) => void }) {
  const [title, setTitle] = useState('');
  const [scope, setScope] = useState<Scope>('College');
  const [category, setCategory] = useState<Category>('Education');
  const [pollQuestion, setPollQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);

  const canSubmit = title.trim() && pollQuestion.trim() && options.every(o => o.trim()) && options.length >= 2;

  const handleAddOption = () => {
    if (options.length < 4) setOptions([...options, '']);
  };

  return (
    <div className="bg-white p-8 rounded-2xl border border-gray-200 shadow-lg">
      <h2 className="text-2xl font-bold mb-8">Create New Topic</h2>
      
      <div className="space-y-6">
        <div>
          <label className="block text-sm font-bold text-gray-700 mb-2">Topic Title</label>
          <input 
            type="text" 
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full p-3 border rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
            placeholder="e.g. Should we adopt a 4-day work week?"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">Initial Scope</label>
            <select 
              value={scope}
              onChange={(e) => setScope(e.target.value as Scope)}
              className="w-full p-3 border rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
            >
              <option value="College">🎓 College</option>
              <option value="City">🏙️ City</option>
              <option value="National">🌍 National</option>
              <option value="Global">🌐 Global</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">Category</label>
            <select 
              value={category}
              onChange={(e) => setCategory(e.target.value as Category)}
              className="w-full p-3 border rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
            >
              <option value="Education">Education</option>
              <option value="Tech">Tech</option>
              <option value="Health">Health</option>
              <option value="Culture">Culture</option>
              <option value="Policy">Policy</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-bold text-gray-700 mb-2">Poll Question</label>
          <input 
            type="text" 
            value={pollQuestion}
            onChange={(e) => setPollQuestion(e.target.value)}
            className="w-full p-3 border rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
            placeholder="Ask your question..."
          />
        </div>

        <div>
          <label className="block text-sm font-bold text-gray-700 mb-2">Poll Options (2-4)</label>
          <div className="space-y-3">
            {options.map((opt, idx) => (
              <input 
                key={idx}
                type="text" 
                value={opt}
                onChange={(e) => {
                  const newOpts = [...options];
                  newOpts[idx] = e.target.value;
                  setOptions(newOpts);
                }}
                className="w-full p-3 border rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                placeholder={`Option ${idx + 1}`}
              />
            ))}
          </div>
          {options.length < 4 && (
            <button 
              onClick={handleAddOption}
              className="mt-3 text-indigo-600 font-bold hover:underline text-sm"
            >
              + Add Option
            </button>
          )}
        </div>

        <div className="flex gap-4 pt-4">
          <button 
            onClick={onCancel}
            className="flex-1 px-6 py-3 border border-gray-300 rounded-lg font-bold hover:bg-gray-50 transition"
          >
            Cancel
          </button>
          <button 
            disabled={!canSubmit}
            onClick={() => onSubmit({ title, scope, category, pollQuestion, pollOptions: options })}
            className="flex-1 px-6 py-3 bg-indigo-600 text-white rounded-lg font-bold hover:bg-indigo-700 disabled:bg-gray-300 transition"
          >
            Create Topic
          </button>
        </div>
      </div>
    </div>
  );
}
