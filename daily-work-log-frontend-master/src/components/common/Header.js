import React, { useState, useEffect, useCallback } from 'react';
import { Navbar, Nav, NavDropdown, Container, Badge } from 'react-bootstrap';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  FaUser,
  FaSignOutAlt,
  FaClipboardList,
  FaHome,
  FaBell,
  FaPlus,
  FaUserPlus,
} from 'react-icons/fa';
import moment from 'moment';
import { useAuth } from '../../context/AuthContext';
import { notificationService } from '../../services/apiService';

const Header = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [expanded, setExpanded] = useState(false);

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const homePath = user?.role === 'Manager' ? '/manager' : '/';

  const fetchNotifications = useCallback(async () => {
    try {
      const response = await notificationService.getUserNotifications();
      setNotifications(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.error('שגיאה בשליפת ההתראות:', error);
    }
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 60000);
    return () => clearInterval(interval);
  }, [user, fetchNotifications]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleMarkAllAsRead = async () => {
    try {
      await notificationService.markAllAsRead();
      fetchNotifications();
    } catch (error) {
      console.error('שגיאה בסימון כל ההתראות כנקראו:', error);
    }
  };

  const handleMarkAsRead = async (id) => {
    try {
      await notificationService.markAsRead(id);
      fetchNotifications();
    } catch (error) {
      console.error('שגיאה בסימון ההתראה כנקראה:', error);
    }
  };

  const close = () => setExpanded(false);

  const navItem = (to, icon, label, end = false) => (
    <Nav.Link as={NavLink} to={to} end={end} onClick={close}>
      {icon}
      <span>{label}</span>
    </Nav.Link>
  );

  return (
    <Navbar expand="lg" className="app-navbar py-2" expanded={expanded} onToggle={setExpanded}>
      <Container>
        <Navbar.Brand as={Link} to={homePath} onClick={close} aria-label="אמאנה – מסך הבית">
          <img src="/amana.png" alt="" height="52" className="d-inline-block align-top" />
        </Navbar.Brand>
        <Navbar.Toggle aria-controls="main-navbar" aria-label="פתיחת תפריט" />
        <Navbar.Collapse id="main-navbar">
          {user && (
            <>
              <Nav className="me-auto">
                {user.role === 'Team Leader' && (
                  <>
                    {navItem('/', <FaHome aria-hidden="true" />, 'לוח בקרה', true)}
                    {navItem('/create-log', <FaPlus aria-hidden="true" />, 'יצירת דיווח')}
                  </>
                )}
                {user.role === 'Manager' && (
                  <>
                    {navItem('/manager', <FaHome aria-hidden="true" />, 'לוח בקרה')}
                    {navItem('/all-logs', <FaClipboardList aria-hidden="true" />, 'כל הדיווחים')}
                    {navItem('/register', <FaUserPlus aria-hidden="true" />, 'הוספת משתמש')}
                  </>
                )}
              </Nav>

              <Nav>
                <NavDropdown
                  align="end"
                  id="notification-dropdown"
                  aria-label={
                    unreadCount > 0 ? `התראות, ${unreadCount} שלא נקראו` : 'התראות'
                  }
                  title={
                    <span className="d-inline-flex align-items-center gap-1">
                      <FaBell aria-hidden="true" />
                      התראות
                      {unreadCount > 0 && (
                        <Badge bg="danger" pill>
                          {unreadCount}
                        </Badge>
                      )}
                    </span>
                  }
                >
                  {notifications.length === 0 ? (
                    <NavDropdown.ItemText className="text-muted">אין התראות</NavDropdown.ItemText>
                  ) : (
                    <>
                      {notifications.slice(0, 6).map((notification) => (
                        <NavDropdown.Item
                          key={notification._id}
                          onClick={() => handleMarkAsRead(notification._id)}
                          className={`notification-item ${notification.isRead ? '' : 'fw-bold'}`}
                        >
                          <div>{notification.message}</div>
                          {notification.createdAt && (
                            <small className="text-muted fw-normal">
                              {moment(notification.createdAt).fromNow()}
                            </small>
                          )}
                        </NavDropdown.Item>
                      ))}
                      {unreadCount > 0 && (
                        <>
                          <NavDropdown.Divider />
                          <NavDropdown.Item onClick={handleMarkAllAsRead}>
                            סמן הכל כנקראו
                          </NavDropdown.Item>
                        </>
                      )}
                    </>
                  )}
                </NavDropdown>

                <NavDropdown
                  align="end"
                  id="user-dropdown"
                  title={
                    <span className="d-inline-flex align-items-center gap-1">
                      <FaUser aria-hidden="true" /> {user.fullName || 'משתמש'}
                    </span>
                  }
                >
                  <NavDropdown.ItemText className="text-muted small">
                    {user.role === 'Manager' ? 'מנהל' : 'ראש צוות'}
                  </NavDropdown.ItemText>
                  <NavDropdown.Divider />
                  <NavDropdown.Item onClick={handleLogout}>
                    <FaSignOutAlt className="me-1" aria-hidden="true" /> התנתקות
                  </NavDropdown.Item>
                </NavDropdown>
              </Nav>
            </>
          )}
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
};

export default Header;
