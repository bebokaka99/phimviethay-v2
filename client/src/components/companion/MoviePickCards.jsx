import React from 'react';
import { Link } from 'react-router-dom';
import { FaFilm, FaPlay } from 'react-icons/fa';

const MoviePickCards = ({ picks = [], onSelect }) => {
    if (!Array.isArray(picks) || picks.length === 0) return null;

    return (
        <div className="space-y-1.5 pt-1">
            {picks.map((movie) => (
                <Link
                    key={movie.slug}
                    to={`/phim/${movie.slug}`}
                    onClick={onSelect}
                    className="flex items-start gap-2.5 p-2 rounded-xl hover:bg-white/10 border border-white/10 hover:border-white/25 transition group"
                >
                    {movie.thumb_url ? (
                        <img
                            src={movie.thumb_url}
                            alt={movie.name}
                            className="w-11 h-16 object-cover rounded-lg shrink-0 bg-white/5 shadow"
                            loading="lazy"
                        />
                    ) : (
                        <div className="w-11 h-16 rounded-lg bg-white/5 flex items-center justify-center text-gray-500 shrink-0">
                            <FaFilm />
                        </div>
                    )}
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                            <p className="text-xs font-bold text-white group-hover:text-red-400 transition truncate">
                                {movie.name}
                            </p>
                            <span className="shrink-0 text-[10px] text-red-400 opacity-80 group-hover:opacity-100 inline-flex items-center gap-1 font-bold">
                                <FaPlay size={8} /> Xem
                            </span>
                        </div>
                        <p className="text-[10px] text-gray-400 mt-0.5">
                            {movie.quality || 'HD'}
                            {movie.year ? ` • ${movie.year}` : ''}
                            {movie.episode_current ? ` • ${movie.episode_current}` : ''}
                        </p>
                        {movie.reason && (
                            <p className="text-[11px] text-amber-200/90 mt-1 line-clamp-2 leading-snug">
                                “{movie.reason}”
                            </p>
                        )}
                    </div>
                </Link>
            ))}
        </div>
    );
};

export default MoviePickCards;
