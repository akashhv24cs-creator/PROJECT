import { useState } from "react";
import { X, CheckCircle } from "lucide-react";

export default function PackageUploadModal({ isOpen, onClose, onSave }) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Hill Station");
  const [startingPrice, setStartingPrice] = useState(4999);
  const [overview, setOverview] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) {
      alert("Please enter a package title.");
      return;
    }

    setSubmitting(true);
    const newPackage = {
      id: `pkg-${Date.now().toString().slice(-5)}`,
      title: title.trim(),
      category,
      status: "live",
      upcomingBatches: 2,
      startingPrice: Number(startingPrice) || 0,
      overview: overview.trim(),
    };

    if (onSave) onSave(newPackage);
    setSubmitting(false);
    handleClose();
  };

  const handleClose = () => {
    setTitle("");
    setOverview("");
    setStartingPrice(4999);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div className="relative w-full max-w-md bg-white rounded-2xl p-6 shadow-xl border border-[#E0E0E0]">
        <div className="flex items-center justify-between pb-3 border-b border-[#E0E0E0] mb-4">
          <h3 className="text-base font-bold text-[#2C2C2C] font-display">Create Tour Package</h3>
          <button
            onClick={handleClose}
            className="p-1 rounded-lg hover:bg-[#F0F0F0] text-[#808080] hover:text-[#2C2C2C]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-bold text-[11px] uppercase tracking-wider text-[#808080] mb-1">
              Package Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Coorg Hill Station & Abbey Falls Tour"
              className="w-full p-2.5 rounded-lg border border-[#E0E0E0] bg-[#F7F4F0] text-[#2C2C2C] focus:outline-none focus:border-[#E87B2C]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-bold text-[11px] uppercase tracking-wider text-[#808080] mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full p-2.5 rounded-lg border border-[#E0E0E0] bg-[#F7F4F0] text-[#2C2C2C] focus:outline-none focus:border-[#E87B2C]"
              >
                <option value="Hill Station">Hill Station</option>
                <option value="Pilgrimage">Pilgrimage</option>
                <option value="Heritage">Heritage</option>
                <option value="Adventure">Adventure</option>
                <option value="Nature">Nature</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-[11px] uppercase tracking-wider text-[#808080] mb-1">
                Starting Fare (₹)
              </label>
              <input
                type="number"
                value={startingPrice}
                onChange={(e) => setStartingPrice(Number(e.target.value))}
                className="w-full p-2.5 rounded-lg border border-[#E0E0E0] bg-[#F7F4F0] text-[#2C2C2C] focus:outline-none focus:border-[#E87B2C] font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-[11px] uppercase tracking-wider text-[#808080] mb-1">
              Brief Description
            </label>
            <textarea
              value={overview}
              onChange={(e) => setOverview(e.target.value)}
              rows={3}
              placeholder="Highlights, itinerary notes, sightseeing points..."
              className="w-full p-2.5 rounded-lg border border-[#E0E0E0] bg-[#F7F4F0] text-[#2C2C2C] focus:outline-none focus:border-[#E87B2C]"
            />
          </div>

          <div className="pt-3 border-t border-[#E0E0E0] flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={handleClose}
              className="px-3.5 py-2 text-xs font-semibold text-[#808080] hover:text-[#2C2C2C]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 bg-[#E87B2C] hover:bg-[#E87B2C]/90 text-white rounded-lg text-xs font-bold shadow-xs cursor-pointer"
            >
              Publish Package
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

