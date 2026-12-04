import React, { useState } from "react";
import api from "../../apis/axiosClient";
import { useAuth } from "../../store/AuthContext";

interface Props {
  open: boolean;
  roomId: number;
  contractId?: number;
  onClose: () => void;
  onSuccess?: () => void;
}

export const ReviewModal: React.FC<Props> = ({
  open,
  roomId,
  contractId,
  onClose,
  onSuccess,
}) => {
  const { showToast } = useAuth();

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const submit = async () => {
    try {
      setLoading(true);

      await api.post(`/reviews/room/${roomId}`, {
        contractId,
        rating,
        comment,
      });

      showToast("Đánh giá thành công", "success");

      onClose();

      if (onSuccess) {
        onSuccess();
      }
    } catch (err: any) {
      showToast(
        err.response?.data?.message || "Không thể gửi đánh giá",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,.5)",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        zIndex: 9999,
      }}
    >
      <div
        className="auth-card"
        style={{
          width: "500px",
          maxWidth: "95%",
        }}
      >
        <h3>Đánh giá phòng</h3>

        <div
          style={{
            display: "flex",
            justifyContent: "center",
            gap: "10px",
            margin: "20px 0",
          }}
        >
          {[1, 2, 3, 4, 5].map((star) => (
            <span
              key={star}
              style={{
                fontSize: "32px",
                cursor: "pointer",
                color: star <= rating ? "#ffc107" : "#ddd",
              }}
              onClick={() => setRating(star)}
            >
              ★
            </span>
          ))}
        </div>

        <textarea
          className="form-control"
          rows={5}
          placeholder="Nhập nhận xét..."
          value={comment}
          maxLength={1000}
          onChange={(e) => setComment(e.target.value)}
        />

        <div
          style={{
            textAlign: "right",
            marginTop: "6px",
            color: "#666",
            fontSize: "12px",
          }}
        >
          {comment.length}/1000
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            gap: "10px",
            marginTop: "20px",
          }}
        >
          <button
            className="btn btn-outline"
            onClick={onClose}
            disabled={loading}
          >
            Hủy
          </button>

          <button
            className="btn btn-primary"
            onClick={submit}
            disabled={loading}
          >
            {loading ? "Đang gửi..." : "Gửi đánh giá"}
          </button>
        </div>
      </div>
    </div>
  );
};