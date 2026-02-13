'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, X, ThumbsUp, Music, User } from 'lucide-react';
import type { Song } from '@/types';

interface QueueProps {
  queue: Song[];
  onRemove: (songId: string) => void;
  onReorder: (songIds: string[]) => void;
}

function SortableSongItem({ song, onRemove }: { song: Song; onRemove: (id: string) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: song.id });
  const style = { transform: CSS.Transform.toString(transform), transition };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/10 
        hover:border-white/20 transition-all group ${isDragging ? 'opacity-50 scale-105 shadow-xl' : ''}`}
    >
      <button {...attributes} {...listeners} className="p-1 rounded hover:bg-white/10 cursor-grab active:cursor-grabbing touch-none">
        <GripVertical className="w-5 h-5 text-slate-400" />
      </button>
      <div className="relative w-16 h-12 rounded-lg overflow-hidden flex-shrink-0">
        <Image src={song.thumbnail} alt={song.title} fill className="object-cover" sizes="64px" />
      </div>
      <div className="flex-1 min-w-0">
        <h4 className="font-medium text-sm line-clamp-1 text-white">{song.title}</h4>
        <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
          <User className="w-3 h-3" /><span>{song.orderedBy}</span>
        </div>
      </div>
      {song.votes > 0 && (
        <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-primary-500/20 text-primary-400">
          <ThumbsUp className="w-3 h-3" /><span className="text-xs font-medium">{song.votes}</span>
        </div>
      )}
      <button onClick={() => onRemove(song.id)} className="p-2 rounded-full opacity-0 group-hover:opacity-100 hover:bg-red-500/20 text-red-400 transition-all">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

export default function Queue({ queue, onRemove, onReorder }: QueueProps) {
  const [items, setItems] = useState(queue);

  useEffect(() => {
    setItems(queue);
  }, [queue]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = items.findIndex((item) => item.id === active.id);
      const newIndex = items.findIndex((item) => item.id === over.id);
      const newItems = arrayMove(items, oldIndex, newIndex);
      setItems(newItems);
      onReorder(newItems.map(item => item.id));
    }
  };

  if (queue.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4">
          <Music className="w-8 h-8 text-slate-500" />
        </div>
        <h3 className="text-lg font-medium text-slate-400">Hàng chờ trống</h3>
        <p className="text-sm text-slate-500 mt-1">Chờ khách hát order bài nhé!</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold">Hàng chờ ({queue.length} bài)</h3>
      </div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={items.map(item => item.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2">
            {items.map((song) => (
              <SortableSongItem key={song.id} song={song} onRemove={onRemove} />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}
