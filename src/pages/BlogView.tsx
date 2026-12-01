import React from 'react';
import { ArrowRight, Calendar, Clock } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export const BlogView: React.FC = () => {
  const { blogs, navigateToBlog } = useStore();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-8">
        <div className="text-xs font-bold uppercase tracking-wider text-[#0F9D58] mb-1">
          Pak-Tajarat Journal
        </div>
        <h1 className="font-display text-3xl font-extrabold text-slate-900 dark:text-white">
          Shopping Guides & Product Insights
        </h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {blogs.map((post) => (
          <article
            key={post.id}
            className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 overflow-hidden flex flex-col hover:shadow-lg transition-shadow"
          >
            <img
              src={post.coverImage || '/assets/products/hero-electronics.jpg'}
              alt={post.title}
              className="w-full h-48 object-cover cursor-pointer"
              onClick={() => navigateToBlog(post)}
            />
            <div className="p-5 flex-1 flex flex-col">
              <div className="flex items-center gap-3 text-xs text-slate-500 mb-2">
                <span className="font-semibold text-[#0F9D58]">{post.category}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  {post.date}
                </span>
              </div>
              <h2
                onClick={() => navigateToBlog(post)}
                className="font-display font-bold text-lg text-slate-900 dark:text-white hover:text-[#0F9D58] cursor-pointer leading-snug mb-2"
              >
                {post.title}
              </h2>
              <p className="text-xs text-slate-600 dark:text-zinc-400 line-clamp-3 mb-4">
                {post.excerpt}
              </p>
              <button
                type="button"
                onClick={() => navigateToBlog(post)}
                className="mt-auto inline-flex items-center gap-1 text-xs font-bold text-[#0F9D58] hover:underline"
              >
                <span>Read Article</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};

export const BlogDetailsView: React.FC = () => {
  const { selectedBlog, blogs, setCurrentView } = useStore();
  const post = selectedBlog || blogs[0];

  if (!post) {
    return (
      <div className="max-w-3xl mx-auto py-16 text-center">
        <p>Article not found.</p>
      </div>
    );
  }

  return (
    <article className="max-w-3xl mx-auto px-4 py-12 space-y-6">
      <button
        type="button"
        onClick={() => setCurrentView('blog', '/blog')}
        className="text-xs font-semibold text-[#0F9D58] hover:underline"
      >
        ← Back to all articles
      </button>

      <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white leading-tight">
        {post.title}
      </h1>

      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
        <span className="font-semibold text-slate-800 dark:text-zinc-200">{post.author}</span>
        <span>·</span>
        <span>{post.date}</span>
        <span>·</span>
        <span className="inline-flex items-center gap-1">
          <Clock className="w-3.5 h-3.5" />
          {post.readTime}
        </span>
      </div>

      {post.coverImage && (
        <img
          src={post.coverImage}
          alt={post.title}
          className="w-full h-72 sm:h-96 object-cover rounded-2xl"
        />
      )}

      <div className="text-base text-slate-700 dark:text-zinc-300 leading-relaxed whitespace-pre-line">
        {post.content}
      </div>
    </article>
  );
};
