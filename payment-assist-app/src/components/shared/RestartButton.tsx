import { useNavigate } from 'react-router-dom';
import { useAppDispatch } from '../../context/AppContext';

export default function RestartButton() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const handleClick = () => {
    dispatch({ type: 'RESET' });
    navigate('/');
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 underline hover:bg-slate-100 hover:text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:ring-offset-2"
    >
      Start over
    </button>
  );
}

export { RestartButton };
