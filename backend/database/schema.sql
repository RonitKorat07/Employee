-- ============================================
-- EmployeeDB: Role & User Tables + Stored Procedures
-- No Foreign Keys
-- ============================================

USE EmployeeDB;
GO

-- 1. Remove old unused tables (if present)
IF OBJECT_ID('dbo.employees', 'U') IS NOT NULL
  DROP TABLE dbo.employees;
GO

IF OBJECT_ID('dbo.users', 'U') IS NOT NULL
  DROP TABLE dbo.users;
GO

-- Drop existing SPs if re-running script
IF OBJECT_ID('dbo.sp_role', 'P') IS NOT NULL
  DROP PROCEDURE dbo.sp_role;
GO

IF OBJECT_ID('dbo.sp_user', 'P') IS NOT NULL
  DROP PROCEDURE dbo.sp_user;
GO

-- ============================================
-- 2. Tables (No Foreign Key)
-- ============================================

IF OBJECT_ID('dbo.role', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.role (
    id INT IDENTITY(1,1) PRIMARY KEY,
    name NVARCHAR(100) NOT NULL UNIQUE,
    active BIT NOT NULL DEFAULT 1,
    createdat DATETIME2 NOT NULL DEFAULT GETDATE(),
    updatedat DATETIME2 NULL
  );

  INSERT INTO dbo.role (name, active)
  VALUES ('employee', 1), ('hr', 1);
END
GO

IF OBJECT_ID('dbo.[user]', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.[user] (
    id INT IDENTITY(1,1) PRIMARY KEY,
    name NVARCHAR(100) NOT NULL,
    email NVARCHAR(150) NOT NULL UNIQUE,
    password NVARCHAR(255) NOT NULL,
    roleid INT NOT NULL DEFAULT 1, -- Defaults to 'user' role (id = 1)
    dob DATE NULL,
    isactive BIT NOT NULL DEFAULT 1,
    refreshtoken NVARCHAR(500) NULL,
    createdat DATETIME2 NOT NULL DEFAULT GETDATE(),
    updatedat DATETIME2 NULL
  );
END
ELSE IF COL_LENGTH('dbo.[user]', 'refreshtoken') IS NULL
BEGIN
  ALTER TABLE dbo.[user]
  ADD refreshtoken NVARCHAR(500) NULL;
END
GO

-- ============================================
-- 3. Stored Procedure: dbo.sp_role
-- @qtype: 'INSERT_UPDATE' | 'SELECT' | 'DELETE'
-- ============================================
CREATE PROCEDURE dbo.sp_role
  @qtype NVARCHAR(50),
  @id INT = NULL,
  @name NVARCHAR(100) = NULL,
  @active BIT = 1
AS
BEGIN
  SET NOCOUNT ON;

  IF @qtype = 'INSERT_UPDATE'
  BEGIN
    IF @id IS NULL OR @id = 0
    BEGIN
      INSERT INTO dbo.role (name, active, createdat)
      VALUES (@name, ISNULL(@active, 1), GETDATE());

      SELECT id, name, active, createdat, updatedat
      FROM dbo.role
      WHERE id = SCOPE_IDENTITY();
    END
    ELSE
    BEGIN
      UPDATE dbo.role
      SET name = ISNULL(@name, name),
          active = ISNULL(@active, active),
          updatedat = GETDATE()
      WHERE id = @id;

      SELECT id, name, active, createdat, updatedat
      FROM dbo.role
      WHERE id = @id;
    END
    RETURN;
  END

  IF @qtype = 'SELECT'
  BEGIN
    SELECT id, name, active, createdat, updatedat
    FROM dbo.role
    WHERE (@id IS NULL OR @id = 0 OR id = @id)
    ORDER BY id ASC;
    RETURN;
  END

  IF @qtype = 'DELETE'
  BEGIN
    DELETE FROM dbo.role
    OUTPUT DELETED.id, DELETED.name
    WHERE id = @id;
    RETURN;
  END

  RAISERROR('Invalid @qtype for sp_role. Use INSERT_UPDATE, SELECT, or DELETE.', 16, 1);
END
GO

-- ============================================
-- 4. Stored Procedure: dbo.sp_user
-- @qtype: 'SELECT' | 'SIGNUP' | 'LOGIN' | 'UPDATE' | 'UPDATE_PROFILE'
--       | 'SAVE_REFRESH_TOKEN' | 'GET_REFRESH_TOKEN' | 'LOGOUT' | 'BIRTHDAYS'
-- ============================================
CREATE PROCEDURE dbo.sp_user
  @qtype NVARCHAR(50),
  @id INT = NULL,
  @name NVARCHAR(100) = NULL,
  @email NVARCHAR(150) = NULL,
  @password NVARCHAR(255) = NULL,
  @roleid INT = NULL,
  @dob DATE = NULL,
  @isactive BIT = NULL,
  @refreshtoken NVARCHAR(500) = NULL
AS
BEGIN
  SET NOCOUNT ON;

  IF @qtype = 'SELECT'
  BEGIN
    SELECT
      u.id,
      u.name,
      u.email,
      u.roleid,
      r.name AS rolename,
      u.dob,
      u.isactive,
      u.createdat,
      u.updatedat
    FROM dbo.[user] u
    LEFT JOIN dbo.role r ON r.id = u.roleid
    WHERE (@id IS NULL OR @id = 0 OR u.id = @id)
    ORDER BY u.id DESC;
    RETURN;
  END

  IF @qtype = 'SIGNUP'
  BEGIN
    IF EXISTS (SELECT 1 FROM dbo.[user] WHERE LOWER(email) = LOWER(@email))
    BEGIN
      RAISERROR('Email already exists.', 16, 1);
      RETURN;
    END

    IF @roleid IS NULL OR @roleid = 0
    BEGIN
      SELECT TOP 1 @roleid = id
      FROM dbo.role
      WHERE LOWER(name) = 'employee';

      SET @roleid = ISNULL(@roleid, 1);
    END

    INSERT INTO dbo.[user] (name, email, password, roleid, dob, isactive, createdat)
    VALUES (@name, LOWER(@email), @password, @roleid, @dob, ISNULL(@isactive, 1), GETDATE());

    DECLARE @newUserId INT = SCOPE_IDENTITY();

    SELECT
      u.id,
      u.name,
      u.email,
      u.roleid,
      r.name AS rolename,
      u.dob,
      u.isactive,
      u.createdat,
      u.updatedat
    FROM dbo.[user] u
    LEFT JOIN dbo.role r ON r.id = u.roleid
    WHERE u.id = @newUserId;
    RETURN;
  END

  IF @qtype = 'LOGIN'
  BEGIN
    SELECT
      u.id,
      u.name,
      u.email,
      u.password,
      u.roleid,
      r.name AS rolename,
      u.dob,
      u.isactive,
      u.createdat,
      u.updatedat
    FROM dbo.[user] u
    LEFT JOIN dbo.role r ON r.id = u.roleid
    WHERE LOWER(u.email) = LOWER(@email)
      AND u.isactive = 1;
    RETURN;
  END

  IF @qtype = 'UPDATE'
  BEGIN
    IF NOT EXISTS (SELECT 1 FROM dbo.[user] WHERE id = @id)
    BEGIN
      RAISERROR('User not found.', 16, 1);
      RETURN;
    END

    IF @email IS NOT NULL
      AND EXISTS (SELECT 1 FROM dbo.[user] WHERE LOWER(email) = LOWER(@email) AND id <> @id)
    BEGIN
      RAISERROR('Email already in use by another user.', 16, 1);
      RETURN;
    END

    UPDATE dbo.[user]
    SET name = ISNULL(@name, name),
        email = ISNULL(LOWER(@email), email),
        password = ISNULL(@password, password),
        roleid = ISNULL(@roleid, roleid),
        dob = ISNULL(@dob, dob),
        isactive = ISNULL(@isactive, isactive),
        updatedat = GETDATE()
    WHERE id = @id;

    SELECT
      u.id,
      u.name,
      u.email,
      u.roleid,
      r.name AS rolename,
      u.dob,
      u.isactive,
      u.createdat,
      u.updatedat
    FROM dbo.[user] u
    LEFT JOIN dbo.role r ON r.id = u.roleid
    WHERE u.id = @id;
    RETURN;
  END

  IF @qtype = 'SAVE_REFRESH_TOKEN'
  BEGIN
    UPDATE dbo.[user]
    SET refreshtoken = @refreshtoken,
        updatedat = GETDATE()
    WHERE id = @id;

    SELECT id, updatedat
    FROM dbo.[user]
    WHERE id = @id;
    RETURN;
  END

  IF @qtype = 'GET_REFRESH_TOKEN'
  BEGIN
    SELECT
      u.id,
      u.name,
      u.email,
      u.roleid,
      r.name AS rolename,
      u.refreshtoken,
      u.isactive
    FROM dbo.[user] u
    LEFT JOIN dbo.role r ON r.id = u.roleid
    WHERE u.id = @id
      AND u.isactive = 1;
    RETURN;
  END

  IF @qtype = 'LOGOUT'
  BEGIN
    UPDATE dbo.[user]
    SET refreshtoken = NULL,
        updatedat = GETDATE()
    WHERE id = @id;

    SELECT id
    FROM dbo.[user]
    WHERE id = @id;
    RETURN;
  END

  IF @qtype = 'BIRTHDAYS'
  BEGIN
    DECLARE @today DATE = CAST(GETDATE() AS DATE);

    WITH BirthdayBase AS (
      SELECT
        u.id,
        u.name,
        u.email,
        u.roleid,
        r.name AS rolename,
        u.dob,
        CASE
          WHEN u.dob IS NULL THEN NULL
          WHEN MONTH(u.dob) = 2 AND DAY(u.dob) = 29
            AND NOT ((YEAR(@today) % 4 = 0 AND YEAR(@today) % 100 <> 0) OR (YEAR(@today) % 400 = 0))
          THEN DATEFROMPARTS(YEAR(@today), 2, 28)
          ELSE DATEFROMPARTS(YEAR(@today), MONTH(u.dob), DAY(u.dob))
        END AS thisyearbirthday
      FROM dbo.[user] u
      LEFT JOIN dbo.role r ON r.id = u.roleid
      WHERE u.isactive = 1
    ),
    BirthdayCalc AS (
      SELECT
        id,
        name,
        email,
        roleid,
        rolename,
        dob,
        CASE
          WHEN dob IS NULL THEN NULL
          WHEN thisyearbirthday < @today THEN
            CASE
              WHEN MONTH(dob) = 2 AND DAY(dob) = 29
                AND NOT (((YEAR(@today) + 1) % 4 = 0 AND (YEAR(@today) + 1) % 100 <> 0) OR ((YEAR(@today) + 1) % 400 = 0))
              THEN DATEFROMPARTS(YEAR(@today) + 1, 2, 28)
              ELSE DATEFROMPARTS(YEAR(@today) + 1, MONTH(dob), DAY(dob))
            END
          ELSE thisyearbirthday
        END AS nextbirthday
      FROM BirthdayBase
    )
    SELECT
      id,
      name,
      email,
      roleid,
      rolename,
      dob,
      nextbirthday,
      CASE
        WHEN nextbirthday IS NULL THEN NULL
        ELSE DATEDIFF(DAY, @today, nextbirthday)
      END AS daysleft,
      CAST(CASE WHEN nextbirthday = @today THEN 1 ELSE 0 END AS BIT) AS istoday
    FROM BirthdayCalc
    ORDER BY
      CASE WHEN dob IS NULL THEN 1 ELSE 0 END ASC,
      DATEDIFF(DAY, @today, nextbirthday) ASC,
      name ASC;
    RETURN;
  END

  IF @qtype = 'UPDATE_PROFILE'
  BEGIN
    IF NOT EXISTS (SELECT 1 FROM dbo.[user] WHERE id = @id AND isactive = 1)
    BEGIN
      RAISERROR('User not found.', 16, 1);
      RETURN;
    END

    IF @name IS NULL OR LTRIM(RTRIM(@name)) = ''
    BEGIN
      RAISERROR('Name is required.', 16, 1);
      RETURN;
    END

    UPDATE dbo.[user]
    SET name = LTRIM(RTRIM(@name)),
        dob = @dob,
        updatedat = GETDATE()
    WHERE id = @id;

    SELECT
      u.id,
      u.name,
      u.email,
      u.roleid,
      r.name AS rolename,
      u.dob,
      u.isactive,
      u.createdat,
      u.updatedat
    FROM dbo.[user] u
    LEFT JOIN dbo.role r ON r.id = u.roleid
    WHERE u.id = @id;
    RETURN;
  END

  RAISERROR('Invalid @qtype for sp_user.', 16, 1);
END
GO

-- ============================================
-- 5. Holiday Table & Stored Procedure (No Foreign Key)
-- ============================================

IF OBJECT_ID('dbo.sp_holiday', 'P') IS NOT NULL
  DROP PROCEDURE dbo.sp_holiday;
GO

IF OBJECT_ID('dbo.holiday', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.holiday (
    id INT IDENTITY(1,1) PRIMARY KEY,
    title NVARCHAR(150) NOT NULL,
    fromdate DATE NOT NULL,
    todate DATE NOT NULL,
    type NVARCHAR(50) NOT NULL DEFAULT 'Public',
    description NVARCHAR(300) NULL,
    isactive BIT NOT NULL DEFAULT 1,
    createdby INT NULL,
    createdat DATETIME2 NOT NULL DEFAULT GETDATE(),
    updatedat DATETIME2 NULL
  );
END
GO

-- @qtype: 'INSERT_UPDATE' | 'SELECT' | 'DELETE'
CREATE PROCEDURE dbo.sp_holiday
  @qtype NVARCHAR(50),
  @id INT = NULL,
  @title NVARCHAR(150) = NULL,
  @fromdate DATE = NULL,
  @todate DATE = NULL,
  @type NVARCHAR(50) = 'Public',
  @description NVARCHAR(300) = NULL,
  @isactive BIT = 1,
  @createdby INT = NULL,
  @year INT = NULL
AS
BEGIN
  SET NOCOUNT ON;

  IF @qtype = 'INSERT_UPDATE'
  BEGIN
    IF @todate IS NULL
      SET @todate = @fromdate;

    IF @todate < @fromdate
    BEGIN
      RAISERROR('To date cannot be earlier than from date.', 16, 1);
      RETURN;
    END

    IF @id IS NULL OR @id = 0
    BEGIN
      INSERT INTO dbo.holiday (title, fromdate, todate, type, description, isactive, createdby, createdat)
      VALUES (@title, @fromdate, @todate, ISNULL(@type, 'Public'), @description, ISNULL(@isactive, 1), @createdby, GETDATE());

      SELECT id, title, fromdate, todate, type, description, isactive, createdby, createdat, updatedat
      FROM dbo.holiday
      WHERE id = SCOPE_IDENTITY();
    END
    ELSE
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM dbo.holiday WHERE id = @id)
      BEGIN
        RAISERROR('Holiday not found.', 16, 1);
        RETURN;
      END

      UPDATE dbo.holiday
      SET title = ISNULL(@title, title),
          fromdate = ISNULL(@fromdate, fromdate),
          todate = ISNULL(@todate, todate),
          type = ISNULL(@type, type),
          description = @description,
          isactive = ISNULL(@isactive, isactive),
          updatedat = GETDATE()
      WHERE id = @id;

      SELECT id, title, fromdate, todate, type, description, isactive, createdby, createdat, updatedat
      FROM dbo.holiday
      WHERE id = @id;
    END
    RETURN;
  END

  IF @qtype = 'SELECT'
  BEGIN
    SELECT id, title, fromdate, todate, type, description, isactive, createdby, createdat, updatedat
    FROM dbo.holiday
    WHERE isactive = 1
      AND (@id IS NULL OR @id = 0 OR id = @id)
      AND (
        @year IS NULL OR @year = 0
        OR YEAR(fromdate) = @year
        OR YEAR(todate) = @year
      )
    ORDER BY fromdate ASC;
    RETURN;
  END

  IF @qtype = 'DELETE'
  BEGIN
    DELETE FROM dbo.holiday
    OUTPUT DELETED.id, DELETED.title
    WHERE id = @id;
    RETURN;
  END

  RAISERROR('Invalid @qtype for sp_holiday. Use INSERT_UPDATE, SELECT, or DELETE.', 16, 1);
END
GO

-- ============================================
-- 6. Leave Management Tables & Stored Procedures (No Foreign Key)
-- ============================================

IF OBJECT_ID('dbo.sp_leave_type', 'P') IS NOT NULL
  DROP PROCEDURE dbo.sp_leave_type;
GO

IF OBJECT_ID('dbo.sp_leave', 'P') IS NOT NULL
  DROP PROCEDURE dbo.sp_leave;
GO

IF OBJECT_ID('dbo.leave_types', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.leave_types (
    id INT IDENTITY(1,1) PRIMARY KEY,
    name NVARCHAR(100) NOT NULL UNIQUE,
    description NVARCHAR(300) NULL,
    isactive BIT NOT NULL DEFAULT 1,
    createdat DATETIME2 NOT NULL DEFAULT GETDATE(),
    updatedat DATETIME2 NULL
  );

  INSERT INTO dbo.leave_types (name, description, isactive)
  VALUES
    ('Casual Leave', 'Short planned or personal time off.', 1),
    ('Sick Leave', 'Medical or health-related leave.', 1),
    ('Emergency Leave', 'Urgent unforeseen personal or family situations.', 1);
END
GO

IF OBJECT_ID('dbo.leaves', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.leaves (
    id INT IDENTITY(1,1) PRIMARY KEY,
    userid INT NOT NULL,
    leavetypeid INT NOT NULL,
    fromdate DATE NOT NULL,
    todate DATE NOT NULL,
    totaldays DECIMAL(5,1) NOT NULL,
    reason NVARCHAR(500) NOT NULL,
    note NVARCHAR(500) NULL,
    status NVARCHAR(20) NOT NULL DEFAULT 'PENDING'
      CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED')),
    reviewedby INT NULL,
    reviewedat DATETIME2 NULL,
    hrreason NVARCHAR(500) NULL,
    createdby INT NOT NULL,
    createdat DATETIME2 NOT NULL DEFAULT GETDATE(),
    updatedat DATETIME2 NULL
  );
END
GO

-- @qtype: 'SELECT' | 'INSERT_UPDATE'
CREATE PROCEDURE dbo.sp_leave_type
  @qtype NVARCHAR(50),
  @id INT = NULL,
  @name NVARCHAR(100) = NULL,
  @description NVARCHAR(300) = NULL,
  @isactive BIT = 1,
  @includeinactive BIT = 0
AS
BEGIN
  SET NOCOUNT ON;

  IF @qtype = 'SELECT'
  BEGIN
    SELECT id, name, description, isactive, createdat, updatedat
    FROM dbo.leave_types
    WHERE (@includeinactive = 1 OR isactive = 1)
      AND (@id IS NULL OR @id = 0 OR id = @id)
    ORDER BY id ASC;
    RETURN;
  END

  IF @qtype = 'INSERT_UPDATE'
  BEGIN
    IF @id IS NULL OR @id = 0
    BEGIN
      INSERT INTO dbo.leave_types (name, description, isactive, createdat)
      VALUES (@name, @description, ISNULL(@isactive, 1), GETDATE());

      SELECT id, name, description, isactive, createdat, updatedat
      FROM dbo.leave_types
      WHERE id = SCOPE_IDENTITY();
    END
    ELSE
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM dbo.leave_types WHERE id = @id)
      BEGIN
        RAISERROR('Leave type not found.', 16, 1);
        RETURN;
      END

      UPDATE dbo.leave_types
      SET name = ISNULL(@name, name),
          description = @description,
          isactive = ISNULL(@isactive, isactive),
          updatedat = GETDATE()
      WHERE id = @id;

      SELECT id, name, description, isactive, createdat, updatedat
      FROM dbo.leave_types
      WHERE id = @id;
    END
    RETURN;
  END

  RAISERROR('Invalid @qtype for sp_leave_type. Use SELECT or INSERT_UPDATE.', 16, 1);
END
GO

-- @qtype: 'APPLY' | 'HR_CREATE' | 'MY_LEAVES' | 'SELECT_ALL'
--       | 'GET_BY_ID' | 'CANCEL' | 'APPROVE' | 'REJECT' | 'SUMMARY'
CREATE PROCEDURE dbo.sp_leave
  @qtype NVARCHAR(50),
  @id INT = NULL,
  @userid INT = NULL,
  @leavetypeid INT = NULL,
  @fromdate DATE = NULL,
  @todate DATE = NULL,
  @reason NVARCHAR(500) = NULL,
  @note NVARCHAR(500) = NULL,
  @status NVARCHAR(20) = NULL,
  @reviewedby INT = NULL,
  @hrreason NVARCHAR(500) = NULL,
  @createdby INT = NULL,
  @search NVARCHAR(100) = NULL
AS
BEGIN
  SET NOCOUNT ON;

  IF @qtype = 'APPLY'
  BEGIN
    BEGIN TRY
      BEGIN TRANSACTION;

      IF @userid IS NULL OR NOT EXISTS (SELECT 1 FROM dbo.[user] WHERE id = @userid AND isactive = 1)
      BEGIN
        RAISERROR('Employee not found or inactive.', 16, 1);
      END

      IF @leavetypeid IS NULL OR NOT EXISTS (SELECT 1 FROM dbo.leave_types WHERE id = @leavetypeid AND isactive = 1)
      BEGIN
        RAISERROR('Selected leave type is invalid or inactive.', 16, 1);
      END

      IF @fromdate IS NULL OR @todate IS NULL OR @todate < @fromdate
      BEGIN
        RAISERROR('To date cannot be earlier than from date.', 16, 1);
      END

      IF EXISTS (
        SELECT 1
        FROM dbo.leaves
        WHERE userid = @userid
          AND status IN ('PENDING', 'APPROVED')
          AND fromdate <= @todate
          AND todate >= @fromdate
      )
      BEGIN
        RAISERROR('You already have a pending or approved leave overlapping these dates.', 16, 1);
      END

      DECLARE @applyDays DECIMAL(5,1) = DATEDIFF(DAY, @fromdate, @todate) + 1;

      INSERT INTO dbo.leaves (
        userid, leavetypeid, fromdate, todate, totaldays,
        reason, note, status, createdby, createdat
      )
      VALUES (
        @userid, @leavetypeid, @fromdate, @todate, @applyDays,
        @reason, @note, 'PENDING', @userid, GETDATE()
      );

      DECLARE @newLeaveId INT = SCOPE_IDENTITY();

      COMMIT TRANSACTION;

      SELECT
        l.id, l.userid, u.name AS employeename, u.email AS employeeemail,
        r.name AS employeerole, l.leavetypeid, lt.name AS leavetypename,
        l.fromdate, l.todate, l.totaldays, l.reason, l.note, l.status,
        l.reviewedby, rv.name AS reviewername, l.reviewedat, l.hrreason,
        l.createdby, cb.name AS creatorname, l.createdat, l.updatedat
      FROM dbo.leaves l
      LEFT JOIN dbo.[user] u ON u.id = l.userid
      LEFT JOIN dbo.role r ON r.id = u.roleid
      LEFT JOIN dbo.leave_types lt ON lt.id = l.leavetypeid
      LEFT JOIN dbo.[user] rv ON rv.id = l.reviewedby
      LEFT JOIN dbo.[user] cb ON cb.id = l.createdby
      WHERE l.id = @newLeaveId;
      RETURN;
    END TRY
    BEGIN CATCH
      IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
      DECLARE @applyErr NVARCHAR(4000) = ERROR_MESSAGE();
      RAISERROR(@applyErr, 16, 1);
      RETURN;
    END CATCH
  END

  IF @qtype = 'HR_CREATE'
  BEGIN
    BEGIN TRY
      BEGIN TRANSACTION;

      IF @userid IS NULL OR NOT EXISTS (SELECT 1 FROM dbo.[user] WHERE id = @userid AND isactive = 1)
      BEGIN
        RAISERROR('Employee not found or inactive.', 16, 1);
      END

      IF @leavetypeid IS NULL OR NOT EXISTS (SELECT 1 FROM dbo.leave_types WHERE id = @leavetypeid AND isactive = 1)
      BEGIN
        RAISERROR('Selected leave type is invalid or inactive.', 16, 1);
      END

      IF @fromdate IS NULL OR @todate IS NULL OR @todate < @fromdate
      BEGIN
        RAISERROR('To date cannot be earlier than from date.', 16, 1);
      END

      IF EXISTS (
        SELECT 1
        FROM dbo.leaves
        WHERE userid = @userid
          AND status IN ('PENDING', 'APPROVED')
          AND fromdate <= @todate
          AND todate >= @fromdate
      )
      BEGIN
        RAISERROR('Selected employee already has a pending or approved leave overlapping these dates.', 16, 1);
      END

      DECLARE @hrDays DECIMAL(5,1) = DATEDIFF(DAY, @fromdate, @todate) + 1;

      INSERT INTO dbo.leaves (
        userid, leavetypeid, fromdate, todate, totaldays,
        reason, note, status, reviewedby, reviewedat, hrreason,
        createdby, createdat
      )
      VALUES (
        @userid, @leavetypeid, @fromdate, @todate, @hrDays,
        @reason, @note, 'APPROVED', @createdby, GETDATE(), @hrreason,
        @createdby, GETDATE()
      );

      DECLARE @hrNewLeaveId INT = SCOPE_IDENTITY();

      COMMIT TRANSACTION;

      SELECT
        l.id, l.userid, u.name AS employeename, u.email AS employeeemail,
        r.name AS employeerole, l.leavetypeid, lt.name AS leavetypename,
        l.fromdate, l.todate, l.totaldays, l.reason, l.note, l.status,
        l.reviewedby, rv.name AS reviewername, l.reviewedat, l.hrreason,
        l.createdby, cb.name AS creatorname, l.createdat, l.updatedat
      FROM dbo.leaves l
      LEFT JOIN dbo.[user] u ON u.id = l.userid
      LEFT JOIN dbo.role r ON r.id = u.roleid
      LEFT JOIN dbo.leave_types lt ON lt.id = l.leavetypeid
      LEFT JOIN dbo.[user] rv ON rv.id = l.reviewedby
      LEFT JOIN dbo.[user] cb ON cb.id = l.createdby
      WHERE l.id = @hrNewLeaveId;
      RETURN;
    END TRY
    BEGIN CATCH
      IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
      DECLARE @hrCreateErr NVARCHAR(4000) = ERROR_MESSAGE();
      RAISERROR(@hrCreateErr, 16, 1);
      RETURN;
    END CATCH
  END

  IF @qtype = 'MY_LEAVES'
  BEGIN
    SELECT
      l.id, l.userid, u.name AS employeename, u.email AS employeeemail,
      r.name AS employeerole, l.leavetypeid, lt.name AS leavetypename,
      l.fromdate, l.todate, l.totaldays, l.reason, l.note, l.status,
      l.reviewedby, rv.name AS reviewername, l.reviewedat, l.hrreason,
      l.createdby, cb.name AS creatorname, l.createdat, l.updatedat
    FROM dbo.leaves l
    LEFT JOIN dbo.[user] u ON u.id = l.userid
    LEFT JOIN dbo.role r ON r.id = u.roleid
    LEFT JOIN dbo.leave_types lt ON lt.id = l.leavetypeid
    LEFT JOIN dbo.[user] rv ON rv.id = l.reviewedby
    LEFT JOIN dbo.[user] cb ON cb.id = l.createdby
    WHERE l.userid = @userid
      AND (@status IS NULL OR @status = '' OR UPPER(l.status) = UPPER(@status))
      AND (@leavetypeid IS NULL OR @leavetypeid = 0 OR l.leavetypeid = @leavetypeid)
    ORDER BY l.createdat DESC, l.id DESC;
    RETURN;
  END

  IF @qtype = 'SELECT_ALL'
  BEGIN
    SELECT
      l.id, l.userid, u.name AS employeename, u.email AS employeeemail,
      r.name AS employeerole, l.leavetypeid, lt.name AS leavetypename,
      l.fromdate, l.todate, l.totaldays, l.reason, l.note, l.status,
      l.reviewedby, rv.name AS reviewername, l.reviewedat, l.hrreason,
      l.createdby, cb.name AS creatorname, l.createdat, l.updatedat
    FROM dbo.leaves l
    LEFT JOIN dbo.[user] u ON u.id = l.userid
    LEFT JOIN dbo.role r ON r.id = u.roleid
    LEFT JOIN dbo.leave_types lt ON lt.id = l.leavetypeid
    LEFT JOIN dbo.[user] rv ON rv.id = l.reviewedby
    LEFT JOIN dbo.[user] cb ON cb.id = l.createdby
    WHERE LOWER(ISNULL(r.name, '')) <> 'hr'
      AND (@userid IS NULL OR @userid = 0 OR l.userid = @userid)
      AND (@leavetypeid IS NULL OR @leavetypeid = 0 OR l.leavetypeid = @leavetypeid)
      AND (@status IS NULL OR @status = '' OR UPPER(l.status) = UPPER(@status))
      AND (@fromdate IS NULL OR l.todate >= @fromdate)
      AND (@todate IS NULL OR l.fromdate <= @todate)
      AND (
        @search IS NULL OR @search = ''
        OR LOWER(u.name) LIKE '%' + LOWER(@search) + '%'
        OR LOWER(u.email) LIKE '%' + LOWER(@search) + '%'
        OR LOWER(lt.name) LIKE '%' + LOWER(@search) + '%'
      )
    ORDER BY
      CASE WHEN l.status = 'PENDING' THEN 0 ELSE 1 END ASC,
      l.createdat DESC,
      l.id DESC;
    RETURN;
  END

  IF @qtype = 'GET_BY_ID'
  BEGIN
    SELECT
      l.id, l.userid, u.name AS employeename, u.email AS employeeemail,
      r.name AS employeerole, l.leavetypeid, lt.name AS leavetypename,
      l.fromdate, l.todate, l.totaldays, l.reason, l.note, l.status,
      l.reviewedby, rv.name AS reviewername, l.reviewedat, l.hrreason,
      l.createdby, cb.name AS creatorname, l.createdat, l.updatedat
    FROM dbo.leaves l
    LEFT JOIN dbo.[user] u ON u.id = l.userid
    LEFT JOIN dbo.role r ON r.id = u.roleid
    LEFT JOIN dbo.leave_types lt ON lt.id = l.leavetypeid
    LEFT JOIN dbo.[user] rv ON rv.id = l.reviewedby
    LEFT JOIN dbo.[user] cb ON cb.id = l.createdby
    WHERE l.id = @id;
    RETURN;
  END

  IF @qtype = 'CANCEL'
  BEGIN
    BEGIN TRY
      BEGIN TRANSACTION;

      DECLARE @cancelOwner INT;
      DECLARE @cancelStatus NVARCHAR(20);

      SELECT @cancelOwner = userid, @cancelStatus = status
      FROM dbo.leaves WITH (UPDLOCK, HOLDLOCK)
      WHERE id = @id;

      IF @cancelOwner IS NULL
      BEGIN
        RAISERROR('Leave request not found.', 16, 1);
      END

      IF @cancelOwner <> @userid
      BEGIN
        RAISERROR('You can only cancel your own leave requests.', 16, 1);
      END

      IF @cancelStatus <> 'PENDING'
      BEGIN
        RAISERROR('Only pending leave requests can be cancelled.', 16, 1);
      END

      UPDATE dbo.leaves
      SET status = 'CANCELLED',
          updatedat = GETDATE()
      WHERE id = @id;

      COMMIT TRANSACTION;

      SELECT
        l.id, l.userid, u.name AS employeename, u.email AS employeeemail,
        r.name AS employeerole, l.leavetypeid, lt.name AS leavetypename,
        l.fromdate, l.todate, l.totaldays, l.reason, l.note, l.status,
        l.reviewedby, rv.name AS reviewername, l.reviewedat, l.hrreason,
        l.createdby, cb.name AS creatorname, l.createdat, l.updatedat
      FROM dbo.leaves l
      LEFT JOIN dbo.[user] u ON u.id = l.userid
      LEFT JOIN dbo.role r ON r.id = u.roleid
      LEFT JOIN dbo.leave_types lt ON lt.id = l.leavetypeid
      LEFT JOIN dbo.[user] rv ON rv.id = l.reviewedby
      LEFT JOIN dbo.[user] cb ON cb.id = l.createdby
      WHERE l.id = @id;
      RETURN;
    END TRY
    BEGIN CATCH
      IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
      DECLARE @cancelErr NVARCHAR(4000) = ERROR_MESSAGE();
      RAISERROR(@cancelErr, 16, 1);
      RETURN;
    END CATCH
  END

  IF @qtype = 'APPROVE'
  BEGIN
    BEGIN TRY
      BEGIN TRANSACTION;

      DECLARE @appUserId INT;
      DECLARE @appStatus NVARCHAR(20);
      DECLARE @appFrom DATE;
      DECLARE @appTo DATE;

      SELECT
        @appUserId = userid,
        @appStatus = status,
        @appFrom = fromdate,
        @appTo = todate
      FROM dbo.leaves WITH (UPDLOCK, HOLDLOCK)
      WHERE id = @id;

      IF @appUserId IS NULL
      BEGIN
        RAISERROR('Leave request not found.', 16, 1);
      END

      IF @appStatus <> 'PENDING'
      BEGIN
        RAISERROR('Only pending leave requests can be approved.', 16, 1);
      END

      IF EXISTS (
        SELECT 1
        FROM dbo.leaves
        WHERE userid = @appUserId
          AND id <> @id
          AND status = 'APPROVED'
          AND fromdate <= @appTo
          AND todate >= @appFrom
      )
      BEGIN
        RAISERROR('Cannot approve because employee already has an approved leave overlapping these dates.', 16, 1);
      END

      UPDATE dbo.leaves
      SET status = 'APPROVED',
          hrreason = @hrreason,
          reviewedby = @reviewedby,
          reviewedat = GETDATE(),
          updatedat = GETDATE()
      WHERE id = @id;

      COMMIT TRANSACTION;

      SELECT
        l.id, l.userid, u.name AS employeename, u.email AS employeeemail,
        r.name AS employeerole, l.leavetypeid, lt.name AS leavetypename,
        l.fromdate, l.todate, l.totaldays, l.reason, l.note, l.status,
        l.reviewedby, rv.name AS reviewername, l.reviewedat, l.hrreason,
        l.createdby, cb.name AS creatorname, l.createdat, l.updatedat
      FROM dbo.leaves l
      LEFT JOIN dbo.[user] u ON u.id = l.userid
      LEFT JOIN dbo.role r ON r.id = u.roleid
      LEFT JOIN dbo.leave_types lt ON lt.id = l.leavetypeid
      LEFT JOIN dbo.[user] rv ON rv.id = l.reviewedby
      LEFT JOIN dbo.[user] cb ON cb.id = l.createdby
      WHERE l.id = @id;
      RETURN;
    END TRY
    BEGIN CATCH
      IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
      DECLARE @approveErr NVARCHAR(4000) = ERROR_MESSAGE();
      RAISERROR(@approveErr, 16, 1);
      RETURN;
    END CATCH
  END

  IF @qtype = 'REJECT'
  BEGIN
    BEGIN TRY
      BEGIN TRANSACTION;

      DECLARE @rejStatus NVARCHAR(20);

      SELECT @rejStatus = status
      FROM dbo.leaves WITH (UPDLOCK, HOLDLOCK)
      WHERE id = @id;

      IF @rejStatus IS NULL
      BEGIN
        RAISERROR('Leave request not found.', 16, 1);
      END

      IF @rejStatus <> 'PENDING'
      BEGIN
        RAISERROR('Only pending leave requests can be rejected.', 16, 1);
      END

      IF @hrreason IS NULL OR LTRIM(RTRIM(@hrreason)) = ''
      BEGIN
        RAISERROR('Rejection reason is required.', 16, 1);
      END

      UPDATE dbo.leaves
      SET status = 'REJECTED',
          hrreason = @hrreason,
          reviewedby = @reviewedby,
          reviewedat = GETDATE(),
          updatedat = GETDATE()
      WHERE id = @id;

      COMMIT TRANSACTION;

      SELECT
        l.id, l.userid, u.name AS employeename, u.email AS employeeemail,
        r.name AS employeerole, l.leavetypeid, lt.name AS leavetypename,
        l.fromdate, l.todate, l.totaldays, l.reason, l.note, l.status,
        l.reviewedby, rv.name AS reviewername, l.reviewedat, l.hrreason,
        l.createdby, cb.name AS creatorname, l.createdat, l.updatedat
      FROM dbo.leaves l
      LEFT JOIN dbo.[user] u ON u.id = l.userid
      LEFT JOIN dbo.role r ON r.id = u.roleid
      LEFT JOIN dbo.leave_types lt ON lt.id = l.leavetypeid
      LEFT JOIN dbo.[user] rv ON rv.id = l.reviewedby
      LEFT JOIN dbo.[user] cb ON cb.id = l.createdby
      WHERE l.id = @id;
      RETURN;
    END TRY
    BEGIN CATCH
      IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
      DECLARE @rejectErr NVARCHAR(4000) = ERROR_MESSAGE();
      RAISERROR(@rejectErr, 16, 1);
      RETURN;
    END CATCH
  END

  IF @qtype = 'SUMMARY'
  BEGIN
    SELECT
      COUNT(*) AS totalrequests,
      ISNULL(SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END), 0) AS pendingrequests,
      ISNULL(SUM(CASE WHEN status = 'APPROVED' THEN 1 ELSE 0 END), 0) AS approvedrequests,
      ISNULL(SUM(CASE WHEN status = 'REJECTED' THEN 1 ELSE 0 END), 0) AS rejectedrequests,
      ISNULL(SUM(CASE WHEN status = 'CANCELLED' THEN 1 ELSE 0 END), 0) AS cancelledrequests,
      ISNULL(SUM(CASE WHEN status = 'APPROVED' THEN totaldays ELSE 0 END), 0) AS approveddays
    FROM dbo.leaves l
    LEFT JOIN dbo.[user] u ON u.id = l.userid
    LEFT JOIN dbo.role r ON r.id = u.roleid
    WHERE (
      (@userid IS NOT NULL AND @userid > 0 AND l.userid = @userid)
      OR ((@userid IS NULL OR @userid = 0) AND LOWER(ISNULL(r.name, '')) <> 'hr')
    );
    RETURN;
  END

  RAISERROR('Invalid @qtype for sp_leave.', 16, 1);
END
GO
