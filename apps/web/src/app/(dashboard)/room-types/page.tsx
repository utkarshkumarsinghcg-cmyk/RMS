'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import {
  Layers,
  Plus,
  Bed,
  Users,
  CheckCircle2,
  XCircle,
  Tag,
  ArrowLeft,
  Sparkles,
  Edit2,
  Trash2,
  Info,
} from 'lucide-react';

interface RoomTypeItem {
  id: string;
  name: string;
  code: string;
  description: string;
  basePriceInPaise: number; // Rule #3
  maxAdults: number;
  maxChildren: number;
  amenities: string[];
  isActive: boolean;
}

const COMMON_AMENITIES = [
  'High-speed Wi-Fi',
  'Air Conditioning',
  'Smart TV 55"',
  'Mini Bar',
  'En-suite Jacuzzi',
  'Private Balcony',
  'Electronic Safe',
  'Work Desk & Chair',
  'Coffee & Tea Maker',
  'Complimentary Breakfast',
  'Bathrobes & Slippers',
  'City Skyline View',
];

const initialRoomTypes: RoomTypeItem[] = [
  {
    id: 'rt-1',
    name: 'Standard King Room',
    code: 'STD',
    description: 'Comfortable king-size bed, workstation, and ensuite modern bathroom with rain shower.',
    basePriceInPaise: 250000, // ₹2,500.00
    maxAdults: 2,
    maxChildren: 1,
    amenities: ['High-speed Wi-Fi', 'Air Conditioning', 'Smart TV 55"', 'Coffee & Tea Maker'],
    isActive: true,
  },
  {
    id: 'rt-2',
    name: 'Deluxe Balcony Suite',
    code: 'DLX',
    description: 'Spacious suite featuring private scenic balcony, living lounge, and complimentary breakfast.',
    basePriceInPaise: 450000, // ₹4,500.00
    maxAdults: 2,
    maxChildren: 2,
    amenities: [
      'High-speed Wi-Fi',
      'Air Conditioning',
      'Smart TV 55"',
      'Mini Bar',
      'Private Balcony',
      'Complimentary Breakfast',
    ],
    isActive: true,
  },
  {
    id: 'rt-3',
    name: 'Executive Business Suite',
    code: 'EXEC',
    description: 'Designed for corporate executives with ergonomic work zone, lounge access, and mini-bar.',
    basePriceInPaise: 750000, // ₹7,500.00
    maxAdults: 3,
    maxChildren: 2,
    amenities: [
      'High-speed Wi-Fi',
      'Air Conditioning',
      'Smart TV 55"',
      'Mini Bar',
      'Electronic Safe',
      'Work Desk & Chair',
      'Bathrobes & Slippers',
    ],
    isActive: true,
  },
  {
    id: 'rt-4',
    name: 'Presidential Penthouse',
    code: 'PRES',
    description: 'Ultra-luxurious top floor penthouse with master jacuzzi, panoramic skyline view, and butler service.',
    basePriceInPaise: 1500000, // ₹15,000.00
    maxAdults: 4,
    maxChildren: 2,
    amenities: [
      'High-speed Wi-Fi',
      'Air Conditioning',
      'Smart TV 55"',
      'Mini Bar',
      'En-suite Jacuzzi',
      'Private Balcony',
      'City Skyline View',
      'Complimentary Breakfast',
      'Bathrobes & Slippers',
    ],
    isActive: true,
  },
];

export default function RoomTypesPage() {
  const [roomTypes, setRoomTypes] = useState<RoomTypeItem[]>(initialRoomTypes);
  const { toast } = useToast();

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [priceInRupees, setPriceInRupees] = useState('');
  const [maxAdults, setMaxAdults] = useState('2');
  const [maxChildren, setMaxChildren] = useState('0');
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleOpenAddModal = () => {
    setEditingId(null);
    setName('');
    setCode('');
    setDescription('');
    setPriceInRupees('');
    setMaxAdults('2');
    setMaxChildren('0');
    setSelectedAmenities(['High-speed Wi-Fi', 'Air Conditioning']);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (rt: RoomTypeItem) => {
    setEditingId(rt.id);
    setName(rt.name);
    setCode(rt.code);
    setDescription(rt.description);
    setPriceInRupees((rt.basePriceInPaise / 100).toString());
    setMaxAdults(rt.maxAdults.toString());
    setMaxChildren(rt.maxChildren.toString());
    setSelectedAmenities(rt.amenities);
    setIsModalOpen(true);
  };

  const toggleAmenity = (amenity: string) => {
    setSelectedAmenities((prev) =>
      prev.includes(amenity) ? prev.filter((a) => a !== amenity) : [...prev, amenity]
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim() || !code.trim() || !priceInRupees) {
      toast({ type: 'error', title: 'Validation Error', message: 'Name, code, and price are required' });
      return;
    }

    const priceNum = parseFloat(priceInRupees);
    if (isNaN(priceNum) || priceNum <= 0) {
      toast({ type: 'error', title: 'Invalid Price', message: 'Price must be a valid positive number' });
      return;
    }

    // Convert to integer paise (Rule #3)
    const basePriceInPaise = Math.round(priceNum * 100);

    // Duplicate code check
    const duplicate = roomTypes.some(
      (rt) => rt.code.toUpperCase() === code.trim().toUpperCase() && rt.id !== editingId
    );
    if (duplicate) {
      toast({
        type: 'error',
        title: 'Duplicate Code',
        message: `Code "${code.trim().toUpperCase()}" is already assigned to another room type`,
      });
      return;
    }

    setIsSubmitting(true);

    setTimeout(() => {
      if (editingId) {
        setRoomTypes((prev) =>
          prev.map((rt) =>
            rt.id === editingId
              ? {
                  ...rt,
                  name: name.trim(),
                  code: code.trim().toUpperCase(),
                  description: description.trim(),
                  basePriceInPaise,
                  maxAdults: parseInt(maxAdults, 10) || 2,
                  maxChildren: parseInt(maxChildren, 10) || 0,
                  amenities: selectedAmenities,
                }
              : rt
          )
        );
        toast({
          type: 'success',
          title: 'Room Type Updated',
          message: `${name.trim()} (${code.trim().toUpperCase()}) updated successfully`,
        });
      } else {
        const newRoomType: RoomTypeItem = {
          id: `rt-${Date.now()}`,
          name: name.trim(),
          code: code.trim().toUpperCase(),
          description: description.trim(),
          basePriceInPaise,
          maxAdults: parseInt(maxAdults, 10) || 2,
          maxChildren: parseInt(maxChildren, 10) || 0,
          amenities: selectedAmenities,
          isActive: true,
        };
        setRoomTypes((prev) => [...prev, newRoomType]);
        toast({
          type: 'success',
          title: 'Room Type Created',
          message: `${newRoomType.name} created with base price ₹${(basePriceInPaise / 100).toLocaleString('en-IN')}`,
        });
      }

      setIsSubmitting(false);
      setIsModalOpen(false);
    }, 300);
  };

  const handleDelete = (id: string, typeName: string) => {
    if (confirm(`Are you sure you want to delete room type "${typeName}"?`)) {
      setRoomTypes((prev) => prev.filter((rt) => rt.id !== id));
      toast({
        type: 'success',
        title: 'Room Type Removed',
        message: `Room type "${typeName}" deleted`,
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Link
              href="/rooms"
              className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition-colors"
              title="Back to Rooms Overview"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Room Types & Pricing</h1>
            <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-brand-100 text-brand-800 border border-brand-200">
              Rule #3 Integer Paise
            </span>
          </div>
          <p className="text-sm text-slate-500 ml-8">
            Define hotel room classes, occupancy limits, base night rates, and premium amenities
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link href="/rooms">
            <Button variant="outline" className="gap-2">
              <Bed className="w-4 h-4" />
              Rooms Matrix
            </Button>
          </Link>
          <Button className="gap-2" onClick={handleOpenAddModal}>
            <Plus className="w-4 h-4" />
            Add Room Type
          </Button>
        </div>
      </div>

      {/* Info Banner */}
      <div className="bg-brand-50/60 border border-brand-200/60 rounded-xl p-4 flex items-start gap-3">
        <Info className="w-5 h-5 text-brand-600 shrink-0 mt-0.5" />
        <div className="text-xs text-brand-900 leading-relaxed">
          <span className="font-semibold">Financial Integrity Rule #3:</span> All hotel room rates are stored
          as positive integer paise in MongoDB (e.g. ₹4,500.00 is stored as <code className="bg-brand-100/70 px-1 py-0.5 rounded font-mono">450000</code>).
          Room types apply across all branches within this business tenant, while room inventories and keycards are branch-specific.
        </div>
      </div>

      {/* Room Types Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {roomTypes.map((rt) => (
          <div
            key={rt.id}
            className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
          >
            <div>
              {/* Top Row: Name, Code, Price */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold text-slate-900">{rt.name}</h3>
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-brand-50 text-brand-700 border border-brand-200">
                      {rt.code}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                    {rt.description}
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-xl font-extrabold text-slate-900">
                    ₹{(rt.basePriceInPaise / 100).toLocaleString('en-IN')}
                  </div>
                  <div className="text-[11px] text-slate-400 font-medium">/ night + taxes</div>
                </div>
              </div>

              {/* Occupancy Badge */}
              <div className="mt-4 flex items-center gap-3 text-xs text-slate-600 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-1.5 font-medium bg-slate-50 px-2.5 py-1 rounded-md">
                  <Users className="w-3.5 h-3.5 text-slate-400" />
                  <span>Max {rt.maxAdults} Adults</span>
                </div>
                {rt.maxChildren > 0 && (
                  <div className="flex items-center gap-1.5 font-medium bg-slate-50 px-2.5 py-1 rounded-md">
                    <span>+ {rt.maxChildren} Children</span>
                  </div>
                )}
                <div className="flex items-center gap-1.5 ml-auto text-emerald-600 font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Active Category</span>
                </div>
              </div>

              {/* Amenities list */}
              <div className="mt-3.5">
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-brand-600" />
                  Included Amenities
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {rt.amenities.map((am) => (
                    <span
                      key={am}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200/60"
                    >
                      <Tag className="w-2.5 h-2.5 text-slate-400" />
                      {am}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs h-8 text-slate-600"
                onClick={() => handleOpenEditModal(rt)}
              >
                <Edit2 className="w-3.5 h-3.5" />
                Edit Rate & Config
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs h-8 text-rose-600 border-rose-200 hover:bg-rose-50"
                onClick={() => handleDelete(rt.id, rt.name)}
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </Button>
            </div>
          </div>
        ))}
      </div>

      {/* Add / Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingId ? 'Edit Room Type' : 'Add New Room Type'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <Input
                label="Room Type Name"
                placeholder="e.g. Deluxe Ocean Suite"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div>
              <Input
                label="Code (Unique)"
                placeholder="e.g. DLX"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detailed description of room furnishings, view, and bed configuration"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <Input
                label="Base Rate (₹ / night)"
                type="number"
                step="0.01"
                placeholder="e.g. 4500.00"
                value={priceInRupees}
                onChange={(e) => setPriceInRupees(e.target.value)}
                required
              />
            </div>
            <div>
              <Input
                label="Max Adults"
                type="number"
                min="1"
                max="10"
                value={maxAdults}
                onChange={(e) => setMaxAdults(e.target.value)}
                required
              />
            </div>
            <div>
              <Input
                label="Max Children"
                type="number"
                min="0"
                max="10"
                value={maxChildren}
                onChange={(e) => setMaxChildren(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Select Amenities
            </label>
            <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto p-1 border border-slate-200 rounded-lg bg-slate-50">
              {COMMON_AMENITIES.map((amenity) => {
                const isSelected = selectedAmenities.includes(amenity);
                return (
                  <button
                    key={amenity}
                    type="button"
                    onClick={() => toggleAmenity(amenity)}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs text-left transition-colors ${
                      isSelected
                        ? 'bg-brand-600 text-white font-semibold'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <CheckCircle2 className={`w-3.5 h-3.5 ${isSelected ? 'text-white' : 'text-slate-300'}`} />
                    <span className="truncate">{amenity}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : editingId ? 'Update Room Type' : 'Create Room Type'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
